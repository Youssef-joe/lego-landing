import { arr, fail, num, obj, ReportInvalid, str } from '@/lib/report/schema';

/**
 * A reuse receipt, as `brico receipt --share` sends it (schema 1): one feature
 * ported from one project into another, what was copied and what the target's
 * own checks said. Counts and names only, never source code or check output.
 * Hours and money saved are worked out here from the lines and the sender's
 * assumptions, so the page never shows a number the CLI merely claimed.
 */

export type ReceiptCheck = { name: string; passed: boolean; seconds: number; errors: number; errorsBefore: number; alsoFailsBefore: boolean };
export type Receipt = {
  schema: 1;
  generatedAt: string;
  tool: string;
  anonymized: boolean;
  feature: { id: string; name: string; title: string; summary: string };
  origin: string;
  target: string;
  at: string;
  seconds: number;
  applied: { files: number; lines: number; unchanged: number; rewrites: number; packages: number; env: number };
  checks: ReceiptCheck[];
  manual: number;
  landed: boolean;
  verified: boolean;
  assumptions: { locPerHour: number; hourlyRate: number; currency: string };
  hoursSaved: number;
  costSaved: number;
};

export const MAX_BYTES = 32 * 1024;
export { ReportInvalid as ReceiptInvalid };

const date = (v: unknown, where: string) => {
  const s = str(v, where, 40);
  if (Number.isNaN(Date.parse(s))) fail(`${where} is not a date`);
  return s;
};

export function parseReceipt(input: unknown): Receipt {
  const r = obj(input, 'receipt');
  if (r['schema'] !== 1) fail('schema must be 1 (update brico)');
  const f = obj(r['feature'], 'feature');
  const ap = obj(r['applied'], 'applied');
  const as = obj(r['assumptions'], 'assumptions');
  const currencyRaw = str(as['currency'], 'assumptions.currency', 20).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyRaw)) fail('assumptions.currency must be a 3-letter code');

  const applied = {
    files: num(ap['files'], 'applied.files', 0, 1e6, 0),
    lines: num(ap['lines'], 'applied.lines', 0, 1e8, 0),
    unchanged: num(ap['unchanged'], 'applied.unchanged', 0, 1e6, 0),
    rewrites: num(ap['rewrites'], 'applied.rewrites', 0, 1e7, 0),
    packages: num(ap['packages'] ?? 0, 'applied.packages', 0, 1e4, 0),
    env: num(ap['env'] ?? 0, 'applied.env', 0, 1e4, 0),
  };
  if (applied.unchanged > applied.files) fail('applied.unchanged is more than applied.files');

  const checks = arr(r['checks'], 'checks', 20).map((c, i): ReceiptCheck => {
    const o = obj(c, `checks[${i}]`);
    return {
      name: str(o['name'], `checks[${i}].name`, 60),
      passed: o['passed'] === true,
      seconds: num(o['seconds'] ?? 0, `checks[${i}].seconds`, 0, 1e6),
      errors: num(o['errors'] ?? 0, `checks[${i}].errors`, 0, 1e7, 0),
      errorsBefore: num(o['errorsBefore'] ?? 0, `checks[${i}].errorsBefore`, 0, 1e7, 0),
      alsoFailsBefore: o['alsoFailsBefore'] === true,
    };
  });

  const assumptions = {
    locPerHour: num(as['locPerHour'], 'assumptions.locPerHour', 1, 10000),
    hourlyRate: num(as['hourlyRate'], 'assumptions.hourlyRate', 0, 100000),
    currency: currencyRaw,
  };
  const hoursSaved = Math.round((applied.lines / assumptions.locPerHour) * 10) / 10;

  return {
    schema: 1,
    generatedAt: date(r['generatedAt'], 'generatedAt'),
    tool: str(r['tool'], 'tool', 60, false) || 'brico',
    anonymized: r['anonymized'] === true,
    feature: {
      id: str(f['id'], 'feature.id', 200),
      name: str(f['name'], 'feature.name', 120),
      title: str(f['title'], 'feature.title', 200, false) || str(f['name'], 'feature.name', 120),
      summary: str(f['summary'], 'feature.summary', 400, false),
    },
    origin: str(r['origin'], 'origin', 120),
    target: str(r['target'], 'target', 120),
    at: date(r['at'], 'at'),
    seconds: num(r['seconds'], 'seconds', 0, 1e6),
    applied,
    checks,
    manual: num(r['manual'] ?? 0, 'manual', 0, 1e4, 0),
    landed: r['landed'] === true,
    verified: checks.length > 0 && checks.every((c) => c.passed),
    assumptions,
    hoursSaved,
    costSaved: Math.round(hoursSaved * assumptions.hourlyRate * 10) / 10,
  };
}

/** "2 min 14 s" / "48 s". */
export function duration(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}
