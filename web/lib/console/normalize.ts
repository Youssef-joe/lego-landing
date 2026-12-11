/**
 * Turns the reports our tools already write into console snapshots. Pure:
 * no storage, no clock except the `now` passed in, so it can be tested alone.
 *
 * Accepted inputs
 *  - brico guard / secure / seo `--json`           tool "brico"
 *  - Oversight code scan and usage-logs export      tool "oversight" / "ai-usage-auditor"
 *  - ScienceWerx monitoring run report              { version: 1, runId, checks: [...] }
 *  - BricoWerx site check (/api/check)              { finalUrl, areas: { accessibility, ... } }
 *    Only its accessibility area is kept: SEO, AEO and security come from
 *    the source scans, which see more than the live page.
 */
import {
  SEVERITIES,
  type Finding,
  type MonitorAlert,
  type MonitorCheck,
  type Severity,
  type Slot,
  type Snapshot,
  type Usage,
  type UsageGroup,
} from './types';

/** SEO rules that are about answer engines and AI agents rather than search ranking. */
export const AEO_RULES = new Set(['SEO003', 'SEO010', 'SEO011']);

/** Newest Oversight report schema this console understands. */
export const OVERSIGHT_SCHEMA = 1;

const MAX_FINDINGS = 2000;
const MAX_TEXT = 2000;

export type Normalized =
  | { kind: 'scan'; name?: string; snapshots: Snapshot[]; skipped: string[] }
  | { kind: 'monitor'; runId: string; runUrl?: string; generatedAt: string; checks: MonitorCheck[]; alerts: MonitorAlert[] };

export class ReportError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

function severity(v: unknown): Severity {
  const s = String(v ?? '').toLowerCase();
  return (SEVERITIES as readonly string[]).includes(s) ? (s as Severity) : 'info';
}

/**
 * Masks things that look like credentials. brico masks snippets before it
 * writes them; this is the second line for reports posted straight from
 * other tools, so a secret never lands in the console's store.
 */
export function maskSecrets(s: string): string {
  return s
    .replace(/(\/\/[^:/\s@]+:)[^@\s/]+@/g, '$1****@')
    .replace(
      /((?:secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key|access[_-]?key|auth)[A-Za-z0-9_-]*["']?\s*[:=]\s*["']?)([^\s"'`,;)]{4,})/gi,
      (_m, k: string, v: string) => k + v.slice(0, 2) + '****',
    )
    .replace(/\b([A-Za-z0-9_\-]{4})[A-Za-z0-9_\-]{24,}\b/g, (m, head: string) =>
      /[0-9]/.test(m) && /[A-Za-z]/.test(m) ? head + '****' : m,
    );
}

function finding(raw: unknown, fallbackSource: string): Finding | null {
  if (!isObj(raw)) return null;
  const rule = str(raw.rule, 40);
  if (!rule) return null;
  const source = str(raw.source, 40) ?? fallbackSource;
  const file = str(raw.file, 500);
  const snippet = str(raw.snippet, 400);
  const f: Finding = {
    key: '',
    rule,
    source,
    category: str(raw.category, 40) ?? source,
    severity: severity(raw.severity),
    title: str(raw.title, 200) ?? rule,
    file,
    line: num(raw.line),
    snippet: snippet && maskSecrets(snippet),
    message: str(raw.message) && maskSecrets(str(raw.message)!),
    why: str(raw.why),
    fix: str(raw.fix),
    autofix: str(raw.autofix, 60),
    seen: str(raw.seen, 200),
  };
  // Same key brico uses (finding.Key): the line is left out so a moved finding stays the same one.
  f.key = [f.source, f.rule, f.file ?? '', (snippet ?? '').trim()].join('|');
  return f;
}

function findings(raw: unknown, fallbackSource: string): Finding[] {
  if (!Array.isArray(raw)) return [];
  const out: Finding[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const f = finding(r, fallbackSource);
    if (!f) continue;
    const k = f.key + '#' + (f.line ?? '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(f);
    if (out.length >= MAX_FINDINGS) break;
  }
  return out;
}

function groups(raw: unknown): UsageGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).slice(0, 50).map((g) => ({
    key: str(g.key, 120) ?? '(unknown)',
    cost: num(g.cost) ?? 0,
    requests: num(g.requests) ?? 0,
    input: num(g.input),
    output: num(g.output),
  }));
}

function usage(raw: unknown): Usage | undefined {
  if (!isObj(raw)) return undefined;
  const period = isObj(raw.period)
    ? { from: str(raw.period.from, 30) ?? '', to: str(raw.period.to, 30) ?? '', days: num(raw.period.days) ?? 0 }
    : null;
  return {
    records: num(raw.records),
    requests: num(raw.requests) ?? 0,
    totalCostUsd: num(raw.totalCostUsd) ?? 0,
    costSource: str(raw.costSource, 20),
    inputTokens: num(raw.inputTokens),
    outputTokens: num(raw.outputTokens),
    cacheReadTokens: num(raw.cacheReadTokens),
    period,
    projectedMonthlyUsd: num(raw.projectedMonthlyUsd) ?? null,
    budgetUsd: num(raw.budgetUsd) ?? null,
    byModel: groups(raw.byModel),
    byUser: groups(raw.byUser),
    byFeature: groups(raw.byFeature),
    byDay: Array.isArray(raw.byDay)
      ? raw.byDay.filter(isObj).slice(-400).map((d) => ({
          day: str(d.day, 30) ?? '',
          cost: num(d.cost) ?? 0,
          requests: num(d.requests) ?? 0,
        }))
      : [],
  };
}

function isoOr(v: unknown, fallback: string) {
  const s = str(v, 40);
  return s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : fallback;
}

function snapshot(slot: Slot, base: Omit<Snapshot, 'slot' | 'findings'>, fs: Finding[]): Snapshot {
  return { ...base, slot, findings: fs };
}

function fromBrico(r: Obj, now: string): Normalized {
  const kind = str(r.kind, 20);
  const notes = Array.isArray(r.notes) ? r.notes.filter((n): n is string => typeof n === 'string').slice(0, 30) : [];
  const all = findings(r.findings, kind === 'seo' ? 'seo' : 'secure');
  const base = {
    tool: 'brico',
    toolVersion: str(r.version, 20),
    scannedAt: isoOr(r.scannedAt, now),
    receivedAt: now,
    filesScanned: num(r.filesScanned),
  };
  const seoNA = notes.some((n) => /SEO checks don't apply/i.test(n));
  const aiNA = notes.some((n) => /^AI usage was not checked/i.test(n));
  const bySource = (s: string) => all.filter((f) => f.source === s);
  const seo = bySource('seo');
  const snaps: Snapshot[] = [];
  const skipped: string[] = [];

  const wantSecurity = kind === 'guard' || kind === 'security';
  const wantSeo = kind === 'guard' || kind === 'seo';
  const wantAi = kind === 'guard';
  if (!wantSecurity && !wantSeo) throw new ReportError(`brico report kind "${kind ?? '?'}" is not one the console reads (guard, security or seo).`);

  if (wantSecurity) {
    // Lessons are team-taught security patterns; they belong with security.
    const sec = all.filter((f) => f.source === 'secure' || f.source === 'lesson');
    snaps.push(snapshot('security', { ...base, notes: notes.filter((n) => !/SEO|AI usage/i.test(n)) }, sec));
  }
  if (wantSeo) {
    if (seoNA) skipped.push('seo', 'aeo');
    else {
      const seoNotes = notes.filter((n) => /SEO|locale|site/i.test(n));
      snaps.push(snapshot('seo', { ...base, notes: seoNotes }, seo.filter((f) => !AEO_RULES.has(f.rule))));
      snaps.push(snapshot('aeo', { ...base, notes: seoNotes }, seo.filter((f) => AEO_RULES.has(f.rule))));
    }
  }
  if (wantAi) {
    if (aiNA) skipped.push('ai-code');
    else snaps.push(snapshot('ai-code', { ...base, tool: 'oversight (via brico)' }, bySource('oversight')));
  }
  return { kind: 'scan', name: str(r.name, 120), snapshots: snaps, skipped };
}

function fromOversight(r: Obj, now: string): Normalized {
  const schema = num(r.schemaVersion);
  if (schema !== undefined && schema > OVERSIGHT_SCHEMA) {
    throw new ReportError(`Oversight report schema ${schema} is newer than this console reads (${OVERSIGHT_SCHEMA}). Update the console.`);
  }
  const kind = str(r.kind, 20) ?? 'code-scan';
  const base = {
    tool: 'oversight',
    toolVersion: str(r.version, 20),
    scannedAt: isoOr(r.scannedAt, now),
    receivedAt: now,
    filesScanned: num(r.filesScanned),
  };
  const fs = findings(r.findings, 'oversight').map((f) => ({ ...f, source: 'oversight' }));
  if (kind === 'usage-logs' || kind === 'billing') {
    return { kind: 'scan', name: str(r.name, 120), snapshots: [{ ...base, slot: 'ai-usage', findings: fs, usage: usage(r.usage) }], skipped: [] };
  }
  return { kind: 'scan', name: str(r.name, 120), snapshots: [{ ...base, slot: 'ai-code', findings: fs }], skipped: [] };
}

const STATUSES = ['up', 'degraded', 'down'] as const;
const status = (v: unknown) => (STATUSES as readonly string[]).includes(String(v)) ? (v as MonitorCheck['status']) : 'down';

function fromMonitor(r: Obj, now: string): Normalized {
  const generatedAt = isoOr(r.generatedAt, now);
  const runUrl = str(r.runUrl, 300);
  const checks: MonitorCheck[] = (Array.isArray(r.checks) ? r.checks : []).filter(isObj).slice(0, 200).flatMap((c) => {
    const id = str(c.id, 80);
    if (!id) return [];
    const s = status(c.status);
    return [{
      id,
      name: str(c.name, 120) ?? id,
      target: str(c.target, 300) ?? '',
      status: s,
      reported: c.reported === undefined ? s : status(c.reported),
      since: str(c.since, 40),
      latencyMs: num(c.latencyMs),
      httpStatus: num(c.httpStatus),
      certDaysLeft: num(c.certDaysLeft),
      reason: str(c.reason, 500),
      checkedAt: isoOr(c.checkedAt, generatedAt),
    }];
  });
  const kinds = ['down', 'still-down', 'recovered', 'degraded'];
  const alerts: MonitorAlert[] = (Array.isArray(r.alerts) ? r.alerts : []).filter(isObj).slice(0, 100).flatMap((a) => {
    const checkId = str(a.checkId, 80);
    if (!checkId || !kinds.includes(String(a.kind))) return [];
    return [{
      at: generatedAt,
      kind: a.kind as MonitorAlert['kind'],
      checkId,
      name: str(a.name, 120) ?? checkId,
      target: str(a.target, 300) ?? '',
      reason: str(a.reason, 500),
      durationMinutes: num(a.durationMinutes),
      startedAt: str(a.startedAt, 40),
      runUrl,
    }];
  });
  return { kind: 'monitor', runId: str(r.runId, 80) ?? generatedAt, runUrl, generatedAt, checks, alerts };
}

function fromSiteCheck(r: Obj, now: string): Normalized {
  const areas = r.areas as Obj;
  const a11y = isObj(areas.accessibility) ? areas.accessibility : null;
  if (!a11y) throw new ReportError('This site check has no accessibility results. Run the check again: it was made before accessibility was added.');
  const url = str(r.finalUrl, 500)!;
  let host = url;
  let path = '/';
  try {
    const u = new URL(url);
    host = u.host;
    path = u.pathname || '/';
  } catch {
    /* keep the raw string */
  }
  // One finding per rule per page. The elements (snippet) change with every
  // markup tweak, so they stay out of the key and triage survives redesigns.
  const fs = findings(a11y.findings, 'a11y').map((f) => ({ ...f, file: path, key: ['a11y', f.rule, path].join('|') }));
  const snap: Snapshot = {
    slot: 'accessibility',
    tool: 'bricowerx site check',
    toolVersion: '1',
    scannedAt: isoOr(r.checkedAt, now),
    receivedAt: now,
    findings: fs,
    notes: [`Checked ${url}`],
  };
  return { kind: 'scan', name: host, snapshots: [snap], skipped: [] };
}

/** Reads any report the console accepts. Throws ReportError with a message fit to show the sender. */
export function normalize(body: unknown, now = new Date().toISOString()): Normalized {
  if (!isObj(body)) throw new ReportError('Expected a JSON object.');
  // `brico guard|secure|seo --json` wraps the report: { report, plan, line, next, ... }.
  if (isObj(body.report) && typeof body.report.tool === 'string') body = body.report;
  if (!isObj(body)) throw new ReportError('Expected a JSON object.');
  if (body.version === 1 && Array.isArray(body.checks) && 'runId' in body) return fromMonitor(body, now);
  const tool = str(body.tool, 40);
  if (tool === 'brico') return fromBrico(body, now);
  if (tool === 'oversight' || tool === 'ai-usage-auditor' || tool === 'aiaudit') return fromOversight(body, now);
  if (typeof body.finalUrl === 'string' && isObj(body.areas)) return fromSiteCheck(body, now);
  throw new ReportError(
    'Not a report the console reads. Send `brico guard --json`, `brico secure --json`, `brico seo --json`, an Oversight JSON export, a monitoring run report, or a site check from /api/check.',
  );
}

/** "Sixty Arabia" -> "sixty-arabia". */
export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
