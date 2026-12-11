import { createHash } from 'node:crypto';
import * as db from '@/lib/console/kv';
import { FetchError, parseTarget } from './fetch';
import { AREAS, checkSite, type SiteReport } from './site';

export const PER_IP_PER_HOUR = 12;
const GLOBAL_PER_HOUR = 600;
const CACHE_SEC = 600;

export class LimitError extends Error {}

/**
 * Storage must never take the free checker down. Each call gets 1.5 s; if the
 * store is slow or gone, limits fall back to a per-instance memory counter
 * and the cache is skipped.
 */
const STORE_MS = 1500;
function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('store timeout')), STORE_MS))]);
}
const memory = new Map<string, { n: number; exp: number }>();
async function count(key: string, ttlSec: number): Promise<number> {
  try {
    return await withTimeout(db.incr(key, ttlSec));
  } catch (e) {
    console.warn('[check] store unavailable, counting in memory:', e instanceof Error ? e.message : e);
    const now = Date.now();
    const hit = memory.get(key);
    const next = hit && hit.exp > now ? { n: hit.n + 1, exp: hit.exp } : { n: 1, exp: now + ttlSec * 1000 };
    memory.set(key, next);
    if (memory.size > 5000) for (const [k, v] of memory) if (v.exp <= now) memory.delete(k);
    return next.n;
  }
}

const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 32);

/** The client address Vercel saw. Only a hash of it is stored. */
export function clientId(req: Request) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return hash(ip);
}

/**
 * Runs a check with a per-visitor and a global hourly limit, and reuses a
 * result less than 10 minutes old so one site is never hammered.
 * `who` is null for trusted callers (the signed-in console, the MCP token).
 */
export async function runCheck(input: string, who: string | null): Promise<{ report: SiteReport; cached: boolean }> {
  const target = parseTarget(input); // reject bad input before spending quota
  const cacheKey = `check:cache:${hash(target.toString())}`;
  const cached = await withTimeout(db.getex<SiteReport>(cacheKey)).catch(() => null);
  // A result cached before an area was added is treated as stale.
  if (cached && AREAS.every((a) => cached.areas?.[a])) return { report: cached, cached: true };

  const hour = new Date().toISOString().slice(0, 13);
  if (who) {
    const n = await count(`check:ip:${who}:${hour}`, 3600);
    if (n > PER_IP_PER_HOUR) throw new LimitError(`That’s ${PER_IP_PER_HOUR} checks this hour. Try again later, or run \`brico seo\` locally for unlimited checks.`);
  }
  const g = await count(`check:all:${hour}`, 3600);
  if (g > GLOBAL_PER_HOUR) throw new LimitError('The checker is busy right now. Try again in a few minutes.');

  const report = await checkSite(target.toString());
  await withTimeout(db.setex(cacheKey, report, CACHE_SEC)).catch(() => undefined);
  return { report, cached: false };
}

export { FetchError };
