/**
 * What the console shows and does, shared by its pages' API routes and by
 * the console MCP server, so an assistant sees exactly what a person sees.
 */
import {
  addEvent,
  checkHistory,
  checksFor,
  getProject,
  getTriage,
  history,
  lastRun,
  listAlerts,
  listChecks,
  listEvents,
  listProjects,
  pillarSummary,
  setTriage,
  snapshots,
  uptime,
} from './store';
import { runCheck } from '@/lib/check/run';
import { normalize } from './normalize';
import { ingest } from './store';
import { isOwner, tenantId } from './tenant';
import { SLOTS, TRIAGE_STATES, type TriageState } from './types';

const DAY = 24 * 60 * 60 * 1000;

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export async function overview() {
  const now = Date.now();
  const [projects, checks, events, alerts, run] = await Promise.all([listProjects(), listChecks(), listEvents(40), listAlerts(20), lastRun()]);

  const checkRows = await Promise.all(
    checks.map(async (c) => {
      const pts = await checkHistory(c.id);
      const day = pts.filter((p) => Date.parse(p.t) >= now - DAY).reverse();
      return {
        ...c,
        uptime24h: uptime(pts, now - DAY),
        uptime7d: uptime(pts, now - 7 * DAY),
        latency24h: day.map((p) => ({ t: p.t, ms: p.ms ?? null, s: p.s })),
      };
    }),
  );

  const rows = await Promise.all(
    projects.map(async (p) => {
      const [snaps, triage] = await Promise.all([snapshots(p.slug), getTriage(p.slug)]);
      const mine = checkRows.filter((c) => checksFor(p, [c]).length > 0);
      const usage = snaps['ai-usage']?.usage;
      return {
        project: p,
        pillars: pillarSummary(snaps, triage),
        observability: mine.length
          ? {
              checks: mine.length,
              down: mine.filter((c) => c.reported === 'down').length,
              degraded: mine.filter((c) => c.reported === 'degraded').length,
              uptime24h: avg(mine.map((c) => c.uptime24h)),
            }
          : null,
        spend: usage
          ? { totalUsd: usage.totalCostUsd, projectedMonthlyUsd: usage.projectedMonthlyUsd ?? null, budgetUsd: usage.budgetUsd ?? null, period: usage.period ?? null }
          : null,
      };
    }),
  );

  return {
    projects: rows,
    checks: checkRows,
    events,
    alerts,
    lastRun: run,
    // Workspaces send with their own key, so they are always ready to receive.
    ingestConfigured: !isOwner() || (process.env['CONSOLE_INGEST_TOKEN'] ?? '').length >= 16,
    runConfigured: isOwner() && Boolean(process.env['CONSOLE_GITHUB_TOKEN']),
  };
}

export async function projectDetail(slug: string) {
  const project = await getProject(slug);
  if (!project) return null;
  const now = Date.now();
  const [snaps, triage, allChecks, alerts, events] = await Promise.all([snapshots(slug), getTriage(slug), listChecks(), listAlerts(200), listEvents(300)]);
  const hist = Object.fromEntries(await Promise.all(SLOTS.map(async (s) => [s, (await history(slug, s, 60)).reverse()] as const)));
  const mine = checksFor(project, allChecks);
  const ids = new Set(mine.map((c) => c.id));
  const checks = await Promise.all(
    mine.map(async (c) => {
      const pts = await checkHistory(c.id);
      return {
        ...c,
        uptime24h: uptime(pts, now - DAY),
        uptime7d: uptime(pts, now - 7 * DAY),
        points: pts.filter((p) => Date.parse(p.t) >= now - 7 * DAY).reverse(),
      };
    }),
  );
  return {
    project,
    snapshots: snaps,
    triage,
    history: hist,
    pillars: pillarSummary(snaps, triage),
    checks,
    alerts: alerts.filter((a) => ids.has(a.checkId)).slice(0, 50),
    events: events.filter((e) => e.project === slug).slice(0, 50),
    runConfigured: isOwner() && Boolean(process.env['CONSOLE_GITHUB_TOKEN']),
  };
}

export class ActionError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const STATE_TEXT: Record<TriageState, string> = {
  acknowledged: 'acknowledged',
  accepted: 'accepted as a risk',
  'false-positive': 'marked a false positive',
};

/** Marks one finding, or reopens it when state is null. Accept and false positive need a note. */
export async function triageFinding(slug: string, input: { key: string; state: TriageState | null; note?: string; title?: string; by?: string }) {
  const key = input.key?.slice(0, 1200) ?? '';
  const note = input.note?.trim().slice(0, 500) ?? '';
  const title = input.title?.slice(0, 200) || 'A finding';
  if (!key) throw new ActionError('Which finding? Send its key.');
  if (input.state !== null && !TRIAGE_STATES.includes(input.state)) {
    throw new ActionError(`state must be one of ${TRIAGE_STATES.join(', ')}, or null to reopen.`);
  }
  if ((input.state === 'accepted' || input.state === 'false-positive') && !note) {
    throw new ActionError('Say why in a note, so the next person knows.');
  }
  if (!(await getProject(slug))) throw new ActionError('No such project.', 404);
  const triage = input.state ? { state: input.state, note: note || undefined, at: new Date().toISOString() } : null;
  await setTriage(slug, key, triage);
  const by = input.by ? ` (${input.by})` : '';
  await addEvent({
    project: slug,
    level: 'info',
    text: input.state ? `${title} ${STATE_TEXT[input.state]}${note ? `: ${note}` : ''}${by}` : `${title} reopened${by}`,
  });
  return triage;
}

const DEFAULT_WORKFLOW = 'brico-console.yml';

/** Starts the project's scan workflow on GitHub Actions. */
export async function runScan(slug: string, by?: string) {
  if (!isOwner()) {
    throw new ActionError('Starting scans from here is for the site owner. Your CI scans on every push: see Setup for the workflow.', 403);
  }
  const token = process.env['CONSOLE_GITHUB_TOKEN'];
  if (!token) {
    throw new ActionError('Scans can’t be started from here yet: set CONSOLE_GITHUB_TOKEN (a GitHub token with Actions: write on the project repos).', 503);
  }
  const p = await getProject(slug);
  if (!p) throw new ActionError('No such project.', 404);
  if (!p.repo) throw new ActionError('Set this project’s GitHub repository first (Settings).');
  const workflow = p.workflow || DEFAULT_WORKFLOW;
  const ref = p.ref || 'main';
  const res = await fetch(`https://api.github.com/repos/${p.repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ref }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const detail = ((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? '';
    const hint =
      res.status === 404
        ? `GitHub can’t find ${workflow} in ${p.repo}, or the token can’t see that repo. Add the workflow from the Setup page.`
        : res.status === 422
          ? `GitHub refused to run it on ${ref}${detail ? `: ${detail}` : ''}. Check the branch and that the workflow has a workflow_dispatch trigger.`
          : `GitHub answered ${res.status}${detail ? `: ${detail}` : ''}.`;
    throw new ActionError(hint, 502);
  }
  await addEvent({ project: slug, level: 'info', text: `Scan started on ${p.repo}@${ref} (${workflow})${by ? ` by ${by}` : ''}` });
  return { actionsUrl: `https://github.com/${p.repo}/actions/workflows/${workflow}`, repo: p.repo, ref, workflow };
}

/**
 * Runs the WCAG check on the project's address and files the result as its
 * accessibility snapshot. Workspaces share the public checker's hourly limit
 * per workspace; the owner is not limited.
 */
export async function checkAccessibilityNow(slug: string) {
  const p = await getProject(slug);
  if (!p) throw new ActionError('No such project.', 404);
  if (!p.url) throw new ActionError('Set this project’s address first (Settings → Production URL).');
  const { report } = await runCheck(p.url, isOwner() ? null : `ws-${tenantId()}`);
  await ingest(normalize(report), slug);
  const a = report.areas.accessibility;
  return { url: report.finalUrl, score: a.score, counts: a.counts, findings: a.findings.length, passed: report.passed.accessibility ?? [] };
}

export { listProjects, listChecks };
