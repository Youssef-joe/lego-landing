import { contrast, parseColor, suggest, toHex } from '@/lib/a11y/contrast';
import { A11Y_LIMITS } from '@/lib/check/limits';
import { clientId, FetchError, LimitError, runCheck } from '@/lib/check/run';
import type { SiteReport } from '@/lib/check/site';
import { handleMcpPost, ToolError, type Tool } from '@/lib/mcp/server';
import { isOpen } from '@/lib/console/score';
import { bearerAccess } from '@/lib/console/auth';
import { addEvent, cleanProject, getProject, LimitReached, saveProject } from '@/lib/console/store';
import { inTenant } from '@/lib/console/tenant';
import { ActionError, checkAccessibilityNow, listChecks, overview, projectDetail, runScan, triageFinding } from '@/lib/console/views';
import { SEVERITIES, type Finding, type Slot } from '@/lib/console/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ctx = { console: boolean; who: string };

const VERSION = '1.0.0';

// ---------- auth ----------


/** Browsers send Origin; a page on another site must not drive this server (DNS-rebinding guidance in the MCP spec). */
function originAllowed(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

// ---------- formatting ----------

const n = (c: Record<string, number>) =>
  (['critical', 'high', 'medium', 'low'] as const).filter((k) => c[k]).map((k) => `${c[k]} ${k}`).join(', ') || 'nothing open';

function siteText(r: SiteReport) {
  const lines = [`${new URL(r.finalUrl).host}: HTTP ${r.status} in ${r.responseMs} ms${r.tls ? `, certificate valid ${r.tls.daysLeft} more days` : ''}.`];
  for (const [area, v] of Object.entries(r.areas)) {
    lines.push(`\n${area.toUpperCase()} ${v.score}/100 (${n(v.counts)})`);
    for (const f of v.findings) lines.push(`- [${f.severity}] ${f.rule} ${f.title}${f.message ? ` (${f.message})` : ''}. Fix: ${f.fix}`);
  }
  lines.push('\nTo fix SEO/AEO from the source code: run `brico seo --fix` (or the brico MCP tool fix_project) in the project.');
  return lines.join('\n');
}

const AREA_SLOTS: Record<string, Slot[]> = {
  security: ['security'],
  seo: ['seo'],
  aeo: ['aeo'],
  accessibility: ['accessibility'],
  ai: ['ai-code', 'ai-usage'],
};

async function mustProject(slug: string) {
  const d = await projectDetail(slug);
  if (!d) throw new ToolError(`No project "${slug}". Call list_projects for the slugs.`);
  return d;
}

const wrap = async <T,>(fn: () => Promise<T>) => {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ActionError || e instanceof FetchError || e instanceof LimitError || e instanceof LimitReached) throw new ToolError(e.message);
    throw e;
  }
};

// ---------- tools ----------

const checkSiteTool: Tool<Ctx> = {
  name: 'check_site',
  title: 'Check a website',
  description:
    'Check a public website from outside: SEO (robots.txt, sitemap, title, description, canonical, alt text…), AEO (llms.txt, JSON-LD structured data, AI crawler rules), accessibility (WCAG 2.2), security headers (HTTPS, HSTS, CSP, framing, cookies) and uptime/TLS (response time, certificate expiry). Returns a 0–100 score per area and every finding with how to fix it.',
  inputSchema: {
    type: 'object',
    properties: { url: { type: 'string', description: 'The site, e.g. example.com or https://example.com/page' } },
    required: ['url'],
  },
  annotations: { readOnlyHint: true, openWorldHint: true },
  run: async (args, ctx) =>
    wrap(async () => {
      const { report } = await runCheck(String(args.url), ctx.console ? null : ctx.who);
      return { text: siteText(report), data: report as unknown as Record<string, unknown> };
    }),
};

function a11yText(r: SiteReport) {
  const a = r.areas.accessibility;
  const lines = [`${new URL(r.finalUrl).host} accessibility ${a.score}/100 (${n(a.counts)}).`];
  for (const f of a.findings) {
    lines.push(`\n[${f.severity}] ${f.rule} ${f.title}${f.message ? ` (${f.message})` : ''}`);
    if (f.why) lines.push(`Why: ${f.why}`);
    if (f.fix) lines.push(`Fix: ${f.fix}`);
    if (f.snippet) lines.push(`Elements:\n${f.snippet}`);
  }
  const passed = r.passed.accessibility ?? [];
  if (passed.length) lines.push(`\nPassed: ${passed.join('; ')}.`);
  lines.push(`\n${A11Y_LIMITS} check_contrast tests colour pairs.`);
  return lines.join('\n');
}

const checkAccessibilityTool: Tool<Ctx> = {
  name: 'check_accessibility',
  title: 'Check a page’s accessibility',
  description:
    'Check a public web page against WCAG 2.2 from its HTML: images without alt text, unlabeled form fields, buttons and links without names, missing lang or title, disabled zoom, invalid ARIA, focusable elements hidden from screen readers, positive tabindex, autoplaying sound, timed refresh, missing main landmark, duplicate ids. Each finding names the WCAG criterion, why it matters, how to fix it, and the offending elements, so you can find them in the source and fix them. Colour contrast and keyboard behaviour need a browser: use check_contrast for colours.',
  inputSchema: {
    type: 'object',
    properties: { url: { type: 'string', description: 'The page, e.g. example.com or https://example.com/pricing' } },
    required: ['url'],
  },
  annotations: { readOnlyHint: true, openWorldHint: true },
  run: async (args, ctx) =>
    wrap(async () => {
      const { report } = await runCheck(String(args.url), ctx.console ? null : ctx.who);
      return { text: a11yText(report), data: { url: report.finalUrl, checkedAt: report.checkedAt, ...report.areas.accessibility, passed: report.passed.accessibility ?? [] } };
    }),
};

const checkContrastTool: Tool<Ctx> = {
  name: 'check_contrast',
  title: 'Check colour contrast',
  description:
    'WCAG 2.2 contrast ratio of a text (or icon) colour on a background colour, with pass/fail for AA and AAA (normal and large text) and non-text UI (3:1), and the closest colour that passes AA when it fails. Accepts hex (#333, #333333, #33333380), rgb()/rgba() and basic colour names; semi-transparent text is blended over the background.',
  inputSchema: {
    type: 'object',
    properties: {
      foreground: { type: 'string', description: 'Text or icon colour, e.g. #6b7280' },
      background: { type: 'string', description: 'Background colour, e.g. #ffffff' },
    },
    required: ['foreground', 'background'],
  },
  annotations: { readOnlyHint: true },
  run: async (args) => {
    const fg = parseColor(String(args.foreground ?? ''));
    const bg = parseColor(String(args.background ?? ''));
    if (!fg || !bg) throw new ToolError(`Couldn’t read ${!fg ? `foreground "${args.foreground}"` : `background "${args.background}"`}. Use hex like #1a2b3c or rgb(26, 43, 60).`);
    const solidBg = { ...bg, a: 1 };
    const c = contrast(fg, solidBg);
    const pf = (b: boolean) => (b ? 'pass' : 'FAIL');
    const fixAA = c.aaNormal ? null : suggest(fg, solidBg, 4.5);
    const fixLarge = c.aaLarge ? null : suggest(fg, solidBg, 3);
    const lines = [
      `${String(args.foreground)} on ${String(args.background)}: ${c.ratio.toFixed(2)}:1`,
      `AA normal text (4.5:1): ${pf(c.aaNormal)} · AA large text (3:1): ${pf(c.aaLarge)} · UI components and icons (3:1): ${pf(c.uiComponents)}`,
      `AAA normal (7:1): ${pf(c.aaaNormal)} · AAA large (4.5:1): ${pf(c.aaaLarge)}`,
    ];
    if (fixAA) lines.push(`Closest text colour that passes AA for normal text: ${toHex(fixAA)}`);
    if (fixLarge) lines.push(`Closest that passes for large text and UI: ${toHex(fixLarge)}`);
    return { text: lines.join('\n'), data: { ...c, suggestAA: fixAA && toHex(fixAA), suggestLarge: fixLarge && toHex(fixLarge) } };
  },
};

const PUBLIC_TOOLS = [checkSiteTool, checkAccessibilityTool, checkContrastTool];

const consoleTools: Tool<Ctx>[] = [
  {
    name: 'list_projects',
    title: 'List projects',
    description:
      'Every project in the BricoWerx Console with its status in each area: observability (uptime, services down), security, SEO, AEO, accessibility and AI usage (0–100 score and open findings), plus AI spend. Start here.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    run: async () => {
      const o = await overview();
      const rows = o.projects.map((r) => ({
        slug: r.project.slug,
        name: r.project.name,
        url: r.project.url ?? null,
        observability: r.observability,
        security: r.pillars.security && { score: r.pillars.security.score, open: r.pillars.security.counts, scannedAt: r.pillars.security.scannedAt },
        seo: r.pillars.seo && { score: r.pillars.seo.score, open: r.pillars.seo.counts, scannedAt: r.pillars.seo.scannedAt },
        aeo: r.pillars.aeo && { score: r.pillars.aeo.score, open: r.pillars.aeo.counts, scannedAt: r.pillars.aeo.scannedAt },
        accessibility: r.pillars.accessibility && { score: r.pillars.accessibility.score, open: r.pillars.accessibility.counts, scannedAt: r.pillars.accessibility.scannedAt },
        ai: r.pillars.ai && { score: r.pillars.ai.score, open: r.pillars.ai.counts, scannedAt: r.pillars.ai.scannedAt },
        spend: r.spend,
      }));
      const text = rows.length
        ? rows
            .map((r) => {
              const p = (label: string, v: { score: number; open: Record<string, number> } | null) => (v ? `${label} ${v.score} (${n(v.open)})` : `${label} not scanned`);
              const obs = r.observability ? `uptime ${r.observability.uptime24h == null ? '—' : (r.observability.uptime24h * 100).toFixed(2) + '%'}${r.observability.down ? `, ${r.observability.down} DOWN` : ''}` : 'no monitoring';
              return `${r.name} [${r.slug}]: ${obs} · ${p('security', r.security)} · ${p('SEO', r.seo)} · ${p('AEO', r.aeo)} · ${p('accessibility', r.accessibility)} · ${p('AI', r.ai)}${r.spend ? ` · AI spend $${r.spend.totalUsd.toFixed(2)}` : ''}`;
            })
            .join('\n')
        : 'No projects yet. Send a report to /api/console/ingest or call add_project.';
      return { text, data: { projects: rows } };
    },
  },
  {
    name: 'get_project',
    title: 'Get project status',
    description: 'One project in detail: scores per area, monitoring checks with uptime and certificate days, recent incidents and activity. Use list_findings for the findings themselves.',
    inputSchema: { type: 'object', properties: { project: { type: 'string', description: 'Project slug from list_projects' } }, required: ['project'] },
    annotations: { readOnlyHint: true },
    run: async (args) => {
      const d = await mustProject(String(args.project));
      const data = {
        project: d.project,
        pillars: d.pillars,
        checks: d.checks.map((c) => ({ id: c.id, name: c.name, target: c.target, status: c.reported, since: c.since, uptime24h: c.uptime24h, uptime7d: c.uptime7d, latencyMs: c.latencyMs, certDaysLeft: c.certDaysLeft, reason: c.reason })),
        incidents: d.alerts.slice(0, 10),
        activity: d.events.slice(0, 15),
        usage: d.snapshots['ai-usage']?.usage ?? null,
      };
      const lines = [`${d.project.name} [${d.project.slug}]${d.project.url ? ` ${d.project.url}` : ''}`];
      for (const [k, v] of Object.entries(d.pillars)) lines.push(`${k}: ${v ? `${v.score}/100, ${n(v.counts)}, scanned ${v.scannedAt}` : 'not scanned'}`);
      for (const c of data.checks) lines.push(`check ${c.name}: ${c.status}${c.reason ? ` (${c.reason})` : ''}, uptime 24h ${c.uptime24h == null ? '—' : (c.uptime24h * 100).toFixed(2) + '%'}${c.certDaysLeft != null ? `, cert ${c.certDaysLeft} days` : ''}`);
      if (data.usage) lines.push(`AI spend $${data.usage.totalCostUsd.toFixed(2)} over ${data.usage.period?.days ?? '?'} days, projected $${data.usage.projectedMonthlyUsd ?? '?'}/month`);
      return { text: lines.join('\n'), data };
    },
  },
  {
    name: 'list_findings',
    title: 'List findings',
    description:
      'Open findings for a project in one area, most severe first, each with file:line, why it matters, how to fix it, and its key (for triage_finding). For fixing in code, the brico MCP tools fix_project / guard_project work on the local checkout.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', description: 'Project slug' },
        area: { type: 'string', enum: ['security', 'seo', 'aeo', 'accessibility', 'ai'], description: 'Default security' },
        min_severity: { type: 'string', enum: [...SEVERITIES], description: 'Only this severity or worse. Default low' },
        include_triaged: { type: 'boolean', description: 'Also show accepted risks and false positives. Default false' },
        limit: { type: 'integer', description: 'Default 50, at most 200' },
      },
      required: ['project'],
    },
    annotations: { readOnlyHint: true },
    run: async (args) => {
      const d = await mustProject(String(args.project));
      const area = String(args.area ?? 'security');
      const min = SEVERITIES.indexOf((args.min_severity as (typeof SEVERITIES)[number]) ?? 'low');
      const limit = Math.min(200, Math.max(1, Number(args.limit ?? 50)));
      const all: Finding[] = AREA_SLOTS[area].flatMap((s) => d.snapshots[s]?.findings ?? []);
      const rows = all
        .filter((f) => SEVERITIES.indexOf(f.severity) <= min)
        .filter((f) => args.include_triaged === true || isOpen(f, d.triage))
        .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
        .slice(0, limit)
        .map((f) => ({ ...f, triage: d.triage[f.key] ?? null }));
      if (!AREA_SLOTS[area].some((s) => d.snapshots[s])) return { text: `${d.project.name} has no ${area} scan yet.`, data: { findings: [] } };
      const text = rows.length
        ? rows.map((f) => `[${f.severity}] ${f.rule} ${f.title} @ ${f.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : 'project'}${f.triage ? ` (${f.triage.state})` : ''}\n  fix: ${f.fix ?? '—'}\n  key: ${f.key}`).join('\n')
        : `No open ${area} findings at that severity.`;
      return { text, data: { findings: rows } };
    },
  },
  {
    name: 'triage_finding',
    title: 'Triage a finding',
    description:
      'Mark a finding: acknowledged (still counts), accepted (a known risk; stops counting), false-positive (stops counting), or reopen. accepted and false-positive need a note saying why. Recorded in the project activity.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string' },
        key: { type: 'string', description: 'The finding key from list_findings' },
        state: { type: 'string', enum: ['acknowledged', 'accepted', 'false-positive', 'reopen'] },
        note: { type: 'string', description: 'Why. Required for accepted and false-positive' },
      },
      required: ['project', 'key', 'state'],
    },
    annotations: { readOnlyHint: false, idempotentHint: true },
    run: async (args) =>
      wrap(async () => {
        const slug = String(args.project);
        const d = await mustProject(slug);
        const f = Object.values(d.snapshots).flatMap((s) => s?.findings ?? []).find((x) => x.key === args.key);
        if (!f) throw new ToolError('No finding with that key in the latest scans. Call list_findings for current keys.');
        const state = args.state === 'reopen' ? null : (args.state as 'acknowledged' | 'accepted' | 'false-positive');
        const t = await triageFinding(slug, { key: f.key, state, note: String(args.note ?? ''), title: f.title, by: 'via MCP' });
        return { text: state ? `${f.title}: ${state}.` : `${f.title} reopened.`, data: { triage: t } };
      }),
  },
  {
    name: 'run_scan',
    title: 'Run a scan',
    description: 'Start the project’s brico scan on GitHub Actions. Results reach the console a few minutes later; check with get_project.',
    inputSchema: { type: 'object', properties: { project: { type: 'string' } }, required: ['project'] },
    annotations: { readOnlyHint: false, openWorldHint: true },
    run: async (args) =>
      wrap(async () => {
        const r = await runScan(String(args.project), 'MCP');
        return { text: `Scan started on ${r.repo}@${r.ref}. Follow it at ${r.actionsUrl}`, data: r };
      }),
  },
  {
    name: 'list_services',
    title: 'List monitored services',
    description: 'Every uptime/TLS check the monitor reports: up, degraded or down, since when, response time, certificate days left.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    run: async () => {
      const checks = await listChecks();
      const text = checks.length
        ? checks.map((c) => `${c.name} (${c.target}): ${c.reported}${c.since ? ` since ${c.since}` : ''}${c.latencyMs != null ? `, ${c.latencyMs} ms` : ''}${c.certDaysLeft != null ? `, cert ${c.certDaysLeft} days` : ''}${c.reason && c.status !== 'up' ? ` — ${c.reason}` : ''}`).join('\n')
        : 'No monitoring data yet.';
      return { text, data: { checks } };
    },
  },
  {
    name: 'check_project_accessibility',
    title: 'Re-check a project’s accessibility',
    description:
      'Runs the WCAG 2.2 check on the project’s production URL now and saves it as the project’s accessibility result (with score history). Then use list_findings with area "accessibility" for the details.',
    inputSchema: { type: 'object', properties: { project: { type: 'string', description: 'Project slug' } }, required: ['project'] },
    annotations: { readOnlyHint: false, openWorldHint: true },
    run: async (args) =>
      wrap(async () => {
        const r = await checkAccessibilityNow(String(args.project));
        return { text: `${new URL(r.url).host}: accessibility ${r.score}/100 (${n(r.counts)}). ${r.findings} finding${r.findings === 1 ? '' : 's'} saved; list_findings area=accessibility shows them.`, data: r };
      }),
  },
  {
    name: 'add_project',
    title: 'Add a project',
    description: 'Add a project to the console before its first report. Reports then go to /api/console/ingest?project=<slug>.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        url: { type: 'string', description: 'Production URL; monitoring checks on this host are matched to it' },
        repo: { type: 'string', description: 'owner/name on GitHub, for run_scan' },
      },
      required: ['name'],
    },
    annotations: { readOnlyHint: false },
    run: async (args) => {
      let p;
      try {
        p = cleanProject({ name: String(args.name), url: args.url as string | undefined, repo: args.repo as string | undefined });
      } catch (e) {
        throw new ToolError((e as Error).message);
      }
      if (await getProject(p.slug)) throw new ToolError(`A project called ${p.slug} already exists.`);
      await saveProject(p);
      await addEvent({ project: p.slug, level: 'info', text: `Project ${p.name} added via MCP` });
      return { text: `Added ${p.name} [${p.slug}].`, data: { project: p } };
    },
  },
];

const INFO_PUBLIC = {
  name: 'bricowerx',
  title: 'BricoWerx',
  version: VERSION,
  instructions:
    'check_site checks any public website for SEO, AEO (AI-agent readiness), accessibility, security headers and TLS. check_accessibility gives the WCAG 2.2 details with the offending elements, and check_contrast tests colour pairs. To check and fix a codebase, install the brico CLI (see https://www.bricowerx.com/download) and run its MCP server (brico mcp). With a BricoWerx Console workspace key this server also lists and triages your projects.',
};

const INFO_CONSOLE = {
  ...INFO_PUBLIC,
  instructions:
    'BricoWerx Console: the status of every project across observability (uptime, TLS), security, SEO, AEO, accessibility and AI usage (Oversight). Start with list_projects, then get_project or list_findings. triage_finding records a decision with a note; run_scan starts a fresh scan on GitHub Actions. To fix findings in code, use the brico MCP tools (guard_project, fix_project) in the project checkout. check_project_accessibility re-checks a project’s live site against WCAG 2.2. check_site, check_accessibility and check_contrast work on any public URL or colours.',
};

const INFO_WORKSPACE = {
  ...INFO_PUBLIC,
  instructions:
    'BricoWerx Console workspace: the status of your projects across security, SEO, AEO, accessibility, AI usage and uptime. Start with list_projects, then get_project or list_findings. triage_finding records a decision with a note. To fix findings in code, use the brico MCP tools (guard_project, fix_project) in the project checkout. check_project_accessibility re-checks a project’s live site against WCAG 2.2. check_site, check_accessibility and check_contrast work on any public URL or colours.',
};

export async function POST(req: Request) {
  if (!originAllowed(req)) return Response.json({ error: 'Cross-origin requests are not allowed.' }, { status: 403 });
  // No token: public tools. The owner's CONSOLE_MCP_TOKEN or a workspace key: that workspace's console.
  const access = await bearerAccess(req, 'CONSOLE_MCP_TOKEN');
  if (access === null) {
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Invalid token. Leave it out for the public tools (check_site, check_accessibility, check_contrast), or use your workspace key from bricowerx.com/console.' } },
      { status: 401, headers: { 'www-authenticate': 'Bearer realm="bricowerx-console"' } },
    );
  }
  if (access === 'none') return handleMcpPost(req, PUBLIC_TOOLS, INFO_PUBLIC, { console: false, who: clientId(req) });
  const ctx: Ctx = { console: true, who: clientId(req) };
  // Starting scans on GitHub uses the owner's token, so workspaces don't get run_scan.
  const tools = access.role === 'owner' ? consoleTools : consoleTools.filter((t) => t.name !== 'run_scan');
  const info = access.role === 'owner' ? INFO_CONSOLE : INFO_WORKSPACE;
  return inTenant(access.tenant, () => handleMcpPost(req, [...tools, ...PUBLIC_TOOLS], info, ctx));
}

/** No server-initiated stream: every answer comes back on the POST. */
export async function GET() {
  return new Response('This is an MCP endpoint (Streamable HTTP). POST JSON-RPC to it; see /docs/mcp.', {
    status: 405,
    headers: { allow: 'POST', 'content-type': 'text/plain; charset=utf-8' },
  });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { allow: 'POST' } });
}
