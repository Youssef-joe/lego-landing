import * as db from './kv';
import { isOwner, tkey } from './tenant';
import { slugify, type Normalized } from './normalize';
import { counts, emptyCounts, isOpen, score } from './score';
import {
  PILLAR_LABEL,
  SLOTS,
  type ConsoleEvent,
  type HistoryPoint,
  type MonitorAlert,
  type MonitorCheck,
  type MonitorPoint,
  type Pillar,
  type Project,
  type Severity,
  type Slot,
  type Snapshot,
  type Triage,
} from './types';

// Every key is scoped to the request's workspace (see tenant.ts).
const K = {
  projects: () => tkey('console:projects'),
  snap: (p: string, s: Slot) => tkey(`console:snap:${p}:${s}`),
  hist: (p: string, s: Slot) => tkey(`console:hist:${p}:${s}`),
  triage: (p: string) => tkey(`console:triage:${p}`),
  events: () => tkey('console:events'),
  checks: () => tkey('console:mon:checks'),
  checkHist: (id: string) => tkey(`console:mon:hist:${id}`),
  alerts: () => tkey('console:mon:alerts'),
  lastRun: () => tkey('console:mon:last'),
};

/** Free workspaces share one small database, so they get limits. */
export const LIMITS = { projects: 5, checks: 20, findings: 400 };

export class LimitReached extends Error {}

const HISTORY_CAP = 120;
/** About a week of 10-minute monitoring runs. */
const CHECK_HISTORY_CAP = 1100;

const slotPillar = (s: Slot): Pillar => (s === 'ai-code' || s === 'ai-usage' ? 'ai' : s);

// ---------- projects ----------

export async function listProjects(): Promise<Project[]> {
  const all = await db.hgetall<Project>(K.projects());
  return Object.values(all).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProject(slug: string): Promise<Project | null> {
  return (await db.hgetall<Project>(K.projects()))[slug] ?? null;
}

export function cleanProject(input: Partial<Project>, existing?: Project | null): Project {
  const name = (input.name ?? existing?.name ?? '').trim().slice(0, 80);
  const slug = existing?.slug ?? slugify(input.slug || name);
  if (!slug) throw new Error('A project needs a name.');
  const url = input.url?.trim();
  if (url && !/^https?:\/\/[^\s]+$/i.test(url)) throw new Error('URL must start with http:// or https://');
  const repo = input.repo?.trim();
  if (repo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error('Repository must look like owner/name.');
  const workflow = input.workflow?.trim();
  if (workflow && !/^[A-Za-z0-9_.-]+\.ya?ml$/.test(workflow)) throw new Error('Workflow must be a file name like brico-console.yml.');
  const ref = input.ref?.trim();
  if (ref && !/^[A-Za-z0-9_./-]{1,100}$/.test(ref)) throw new Error('Branch name has characters a branch cannot have.');
  return {
    slug,
    name: name || slug,
    url: url || undefined,
    repo: repo || undefined,
    workflow: workflow || undefined,
    ref: ref || undefined,
    checks: (input.checks ?? existing?.checks ?? []).map((c) => String(c).trim()).filter(Boolean).slice(0, 30),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
}

export async function saveProject(p: Project) {
  if (!isOwner()) {
    const all = await db.hgetall<Project>(K.projects());
    if (!all[p.slug] && Object.keys(all).length >= LIMITS.projects) {
      throw new LimitReached(`A free workspace holds ${LIMITS.projects} projects. Remove one in its Settings first.`);
    }
  }
  await db.hset(K.projects(), p.slug, p);
}

export async function deleteProject(slug: string) {
  await db.hdel(K.projects(), slug);
  await db.del(...SLOTS.flatMap((s) => [K.snap(slug, s), K.hist(slug, s)]), K.triage(slug));
}

/** Removes everything the current workspace stored. */
export async function deleteAllData() {
  const [projects, checks] = await Promise.all([listProjects(), db.hgetall<MonitorCheck>(K.checks())]);
  for (const p of projects) await deleteProject(p.slug);
  await db.del(K.projects(), K.events(), K.checks(), K.alerts(), K.lastRun(), ...Object.keys(checks).map((id) => K.checkHist(id)));
}

// ---------- triage ----------

export async function getTriage(slug: string) {
  return db.hgetall<Triage>(K.triage(slug));
}

export async function setTriage(slug: string, key: string, t: Triage | null) {
  if (t) await db.hset(K.triage(slug), key, t);
  else await db.hdel(K.triage(slug), key);
}

// ---------- events ----------

export async function addEvent(e: Omit<ConsoleEvent, 'at'> & { at?: string }) {
  await db.push(K.events(), { at: new Date().toISOString(), ...e }, 300);
}

export async function listEvents(n = 60) {
  return db.range<ConsoleEvent>(K.events(), n);
}

// ---------- ingest ----------

const fmtCounts = (c: Record<Severity, number>) => {
  const parts = (['critical', 'high', 'medium', 'low'] as const).filter((k) => c[k] > 0).map((k) => `${c[k]} ${k}`);
  return parts.length ? parts.join(', ') : 'nothing found';
};

export type IngestResult =
  | { kind: 'scan'; project: string; created: boolean; stored: Slot[]; skipped: string[] }
  | { kind: 'monitor'; checks: number; alerts: number };

export async function ingest(n: Normalized, projectHint?: string): Promise<IngestResult> {
  if (n.kind === 'monitor') return ingestMonitor(n);

  const slug = slugify(projectHint || n.name || '');
  if (!slug) throw new Error('Could not tell which project this is. Add ?project=<slug> to the URL.');
  let project = await getProject(slug);
  const created = !project;
  if (!project) {
    project = cleanProject({ slug, name: n.name || slug });
    await saveProject(project);
    await addEvent({ project: slug, level: 'info', text: `New project ${project.name} from its first report` });
  }
  const triage = await getTriage(slug);

  for (const snap of n.snapshots) {
    if (!isOwner() && snap.findings.length > LIMITS.findings) {
      const rank = { critical: 0, high: 1, medium: 2, low: 3, info: 4 } as Record<string, number>;
      const total = snap.findings.length;
      snap.findings = [...snap.findings].sort((a, b) => (rank[a.severity] ?? 5) - (rank[b.severity] ?? 5)).slice(0, LIMITS.findings);
      await addEvent({ project: slug, level: 'info', text: `Kept the ${LIMITS.findings} most serious of ${total} findings (free workspace limit)` });
    }
    const prev = await db.get<Snapshot>(K.snap(slug, snap.slot));
    await db.set(K.snap(slug, snap.slot), snap);
    const open = snap.findings.filter((f) => isOpen(f, triage));
    const c = counts(open);
    const point: HistoryPoint = { at: snap.scannedAt, counts: c, score: score(c), costUsd: snap.usage?.totalCostUsd };
    await db.push(K.hist(slug, snap.slot), point, HISTORY_CAP);

    const pillar = slotPillar(snap.slot);
    const label = snap.slot === 'ai-usage' ? 'AI spend' : snap.slot === 'ai-code' ? 'AI code scan' : PILLAR_LABEL[pillar];
    let added = 0;
    let fixed = 0;
    if (prev) {
      const before = new Set(prev.findings.map((f) => f.key));
      const now = new Set(snap.findings.map((f) => f.key));
      added = [...now].filter((k) => !before.has(k)).length;
      fixed = [...before].filter((k) => !now.has(k)).length;
    }
    const delta = added || fixed ? ` (${added} new, ${fixed} fixed)` : '';
    const spend = snap.usage ? ` · $${snap.usage.totalCostUsd.toFixed(2)} spend` : '';
    await addEvent({
      project: slug,
      pillar,
      level: c.critical || c.high ? 'bad' : fixed > 0 && added === 0 ? 'good' : 'info',
      text: `${label}: ${fmtCounts(c)}${delta}${spend}`,
    });
  }
  return { kind: 'scan', project: slug, created, stored: n.snapshots.map((s) => s.slot), skipped: n.skipped };
}

async function ingestMonitor(n: Extract<Normalized, { kind: 'monitor' }>): Promise<IngestResult> {
  const before = await db.hgetall<MonitorCheck>(K.checks());
  let room = isOwner() ? Infinity : LIMITS.checks - Object.keys(before).length;
  for (const c of n.checks) {
    if (!before[c.id]) {
      if (room <= 0) continue;
      room--;
    }
    await db.hset(K.checks(), c.id, c);
    await db.push(K.checkHist(c.id), { t: c.checkedAt, s: c.status, ms: c.latencyMs } satisfies MonitorPoint, CHECK_HISTORY_CAP);
    const was = before[c.id]?.reported;
    if (was && was !== c.reported) {
      await addEvent({
        pillar: 'observability',
        level: c.reported === 'up' ? 'good' : 'bad',
        text: `${c.name} is ${c.reported}${c.reason ? `: ${c.reason}` : ''}`,
      });
    }
  }
  for (const a of n.alerts) await db.push(K.alerts(), a, 300);
  await db.set(K.lastRun(), { runId: n.runId, runUrl: n.runUrl, generatedAt: n.generatedAt });
  return { kind: 'monitor', checks: n.checks.length, alerts: n.alerts.length };
}

// ---------- reads ----------

const host = (u: string) => {
  try {
    return new URL(u.includes('://') ? u : `https://${u}`).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Checks on the project's host, plus any it names by id. */
export function checksFor(p: Project, checks: MonitorCheck[]): MonitorCheck[] {
  const h = p.url ? host(p.url) : '';
  const ids = new Set(p.checks ?? []);
  return checks.filter((c) => ids.has(c.id) || (h && host(c.target) === h));
}

export function uptime(points: MonitorPoint[], sinceMs: number): number | null {
  const pts = points.filter((p) => Date.parse(p.t) >= sinceMs);
  if (pts.length === 0) return null;
  return pts.filter((p) => p.s !== 'down').length / pts.length;
}

export async function listChecks(): Promise<MonitorCheck[]> {
  return Object.values(await db.hgetall<MonitorCheck>(K.checks())).sort((a, b) => a.name.localeCompare(b.name));
}

export async function checkHistory(id: string, n = CHECK_HISTORY_CAP) {
  return db.range<MonitorPoint>(K.checkHist(id), n);
}

export async function listAlerts(n = 100) {
  return db.range<MonitorAlert>(K.alerts(), n);
}

export async function lastRun() {
  return db.get<{ runId: string; runUrl?: string; generatedAt: string }>(K.lastRun());
}

export async function snapshots(slug: string): Promise<Partial<Record<Slot, Snapshot>>> {
  const out: Partial<Record<Slot, Snapshot>> = {};
  await Promise.all(
    SLOTS.map(async (s) => {
      const v = await db.get<Snapshot>(K.snap(slug, s));
      if (v) out[s] = v;
    }),
  );
  return out;
}

export async function history(slug: string, slot: Slot, n = HISTORY_CAP) {
  return db.range<HistoryPoint>(K.hist(slug, slot), n);
}

/** Open counts and score per pillar (AI merges its two slots). */
export function pillarSummary(snaps: Partial<Record<Slot, Snapshot>>, triage: Record<string, Triage>) {
  const sum = (slots: Slot[]) => {
    const present = slots.map((s) => snaps[s]).filter((s): s is Snapshot => !!s);
    if (present.length === 0) return null;
    const open = present.flatMap((s) => s.findings).filter((f) => isOpen(f, triage));
    const c = counts(open);
    const scannedAt = present.map((s) => s.scannedAt).sort().at(-1)!;
    const total = present.reduce((n, s) => n + s.findings.length, 0);
    return { counts: c, score: score(c), scannedAt, open: open.length, total };
  };
  return {
    security: sum(['security']),
    seo: sum(['seo']),
    aeo: sum(['aeo']),
    accessibility: sum(['accessibility']),
    ai: sum(['ai-code', 'ai-usage']),
  };
}

export { emptyCounts };
