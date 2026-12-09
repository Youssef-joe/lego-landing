import { SEVERITIES, type Finding, type Severity, type Triage } from './types';

/** Points one open finding takes off a 100-point score. */
export const WEIGHT: Record<Severity, number> = { critical: 25, high: 10, medium: 4, low: 1, info: 0 };

export function emptyCounts(): Record<Severity, number> {
  return { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
}

export function counts(fs: Finding[]): Record<Severity, number> {
  const c = emptyCounts();
  for (const f of fs) c[f.severity]++;
  return c;
}

/**
 * 100 × e^(−weight/80), where weight sums every open finding. One critical
 * gives 73, one high 88. It falls steeply at first and then flattens, so a
 * project with 30 problems still ranks below one with 10 instead of both
 * sitting at 0.
 */
export function score(c: Record<Severity, number>): number {
  let w = 0;
  for (const k of SEVERITIES) w += c[k] * WEIGHT[k];
  return Math.round(100 * Math.exp(-w / 80));
}

/** Accepted risks and false positives no longer count; acknowledged ones still do. */
export function isOpen(f: Finding, triage: Record<string, Triage>): boolean {
  const t = triage[f.key];
  return !t || t.state === 'acknowledged';
}

export function worst(c: Record<Severity, number>): Severity | null {
  for (const k of SEVERITIES) if (c[k] > 0 && k !== 'info') return k;
  return null;
}

export type Grade = 'good' | 'warning' | 'serious' | 'critical' | 'none';

/** One word for a pillar's state, driven by its worst open finding. */
export function grade(c: Record<Severity, number> | null): Grade {
  if (!c) return 'none';
  const w = worst(c);
  if (w === 'critical') return 'critical';
  if (w === 'high') return 'serious';
  if (w === 'medium') return 'warning';
  return 'good';
}
