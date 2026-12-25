/**
 * The Duplicate Feature Report, as `brico dupes --share` sends it (schema 1).
 * It holds feature names, summaries and line counts, never source code.
 * parseReport keeps only the fields below, trims every string and checks the
 * numbers, so what we store and render is exactly this shape. `copied` and
 * `copies` (brico 0.3 and later) are optional: older reports read as no copies.
 */

/** copied: most of its code is word for word in a larger implementation (no build hours). */
export type Impl = { id: string; project: string; name: string; title: string; summary: string; loc: number; files: number; stack: Record<string, string>; copied: boolean };
export type Group = { title: string; summary: string; keep: string; hoursRebuilt: number; copies: number; implementations: Impl[] };
export type Report = {
  schema: 1;
  generatedAt: string;
  tool: string;
  anonymized: boolean;
  assumptions: { locPerHour: number; hourlyRate: number; currency: string; minSimilarity: number };
  totals: { projects: number; features: number; groups: number; implementations: number; redundant: number; copies: number; hoursRebuilt: number; costRebuilt: number };
  projects: Array<{ name: string; features: number }>;
  groups: Group[];
};

export const MAX_BYTES = 256 * 1024;
const MAX_GROUPS = 200;
const MAX_IMPLS = 20;
const MAX_PROJECTS = 200;

export class ReportInvalid extends Error {}

export const fail = (msg: string): never => {
  throw new ReportInvalid(msg);
};

export function str(v: unknown, where: string, max = 400, required = true): string {
  if (v === undefined || v === null) return required ? fail(`${where} is missing`) : '';
  if (typeof v !== 'string') return fail(`${where} must be text`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  if (required && !s) fail(`${where} is empty`);
  return s;
}

export function num(v: unknown, where: string, min = 0, max = 1e9, decimals = 1): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fail(`${where} must be a number`);
  if (v < min || v > max) fail(`${where} is out of range`);
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

export const obj = (v: unknown, where: string): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : fail(`${where} must be an object`);

export const arr = (v: unknown, where: string, max: number): unknown[] => {
  if (!Array.isArray(v)) return fail(`${where} must be a list`);
  if (v.length > max) fail(`${where} has more than ${max} entries`);
  return v;
};

/** An optional count: missing (older brico) reads as 0. */
const count = (v: unknown, where: string): number => (v === undefined || v === null ? 0 : num(v, where, 0, 1e9, 0));

function stack(v: unknown, where: string): Record<string, string> {
  if (v === undefined || v === null) return {};
  const o = obj(v, where);
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(o).slice(0, 20)) out[str(k, `${where} key`, 40)] = str(val, `${where}.${k}`, 80);
  return out;
}

export function parseReport(input: unknown): Report {
  const r = obj(input, 'report');
  if (r['schema'] !== 1) fail('schema must be 1 (update brico)');
  const generatedAt = str(r['generatedAt'], 'generatedAt', 40);
  if (Number.isNaN(Date.parse(generatedAt))) fail('generatedAt must be a date');

  const a = obj(r['assumptions'], 'assumptions');
  const assumptions = {
    locPerHour: num(a['locPerHour'], 'assumptions.locPerHour', 1, 10000),
    hourlyRate: num(a['hourlyRate'], 'assumptions.hourlyRate', 0, 100000),
    currency: str(a['currency'], 'assumptions.currency', 20).toUpperCase(),
    minSimilarity: num(a['minSimilarity'], 'assumptions.minSimilarity', 0, 1, 2),
  };
  if (!/^[A-Z]{3}$/.test(assumptions.currency)) fail('assumptions.currency must be a 3-letter code');

  const t = obj(r['totals'], 'totals');
  const totals = {
    projects: num(t['projects'], 'totals.projects'),
    features: num(t['features'], 'totals.features'),
    groups: num(t['groups'], 'totals.groups'),
    implementations: num(t['implementations'], 'totals.implementations'),
    redundant: num(t['redundant'], 'totals.redundant'),
    copies: count(t['copies'], 'totals.copies'),
    hoursRebuilt: num(t['hoursRebuilt'], 'totals.hoursRebuilt'),
    costRebuilt: num(t['costRebuilt'], 'totals.costRebuilt'),
  };

  const projects = arr(r['projects'], 'projects', MAX_PROJECTS).map((p, i) => {
    const o = obj(p, `projects[${i}]`);
    return { name: str(o['name'], `projects[${i}].name`, 120), features: num(o['features'], `projects[${i}].features`) };
  });

  const groups = arr(r['groups'], 'groups', MAX_GROUPS).map((g, i) => {
    const o = obj(g, `groups[${i}]`);
    const implementations = arr(o['implementations'], `groups[${i}].implementations`, MAX_IMPLS).map((x, j) => {
      const w = `groups[${i}].implementations[${j}]`;
      const m = obj(x, w);
      return {
        id: str(m['id'], `${w}.id`, 200),
        project: str(m['project'], `${w}.project`, 120),
        name: str(m['name'], `${w}.name`, 120),
        title: str(m['title'], `${w}.title`, 200),
        summary: str(m['summary'], `${w}.summary`, 400, false),
        loc: num(m['loc'], `${w}.loc`),
        files: num(m['files'], `${w}.files`),
        stack: stack(m['stack'], `${w}.stack`),
        copied: m['copied'] === true,
      };
    });
    if (implementations.length < 2) fail(`groups[${i}] needs at least two implementations`);
    return {
      title: str(o['title'], `groups[${i}].title`, 200),
      summary: str(o['summary'], `groups[${i}].summary`, 400, false),
      keep: str(o['keep'], `groups[${i}].keep`, 200),
      hoursRebuilt: num(o['hoursRebuilt'], `groups[${i}].hoursRebuilt`),
      copies: count(o['copies'], `groups[${i}].copies`),
      implementations,
    };
  });

  if (totals.copies > totals.redundant) fail('totals.copies is more than totals.redundant');

  return {
    schema: 1,
    generatedAt,
    tool: str(r['tool'], 'tool', 60, false) || 'brico',
    anonymized: r['anonymized'] === true,
    assumptions,
    totals,
    projects,
    groups,
  };
}

/** "€1,234" style money in the report's currency. */
export function money(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${Math.round(n).toLocaleString('en-US')} ${currency}`;
  }
}

export const hours = (n: number) => `${Math.round(n).toLocaleString('en-US')} h`;
