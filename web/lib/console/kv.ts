/**
 * The handful of storage operations the console needs, on whichever backend
 * the site already uses: Vercel KV, then REDIS_URL, then a local JSON file for
 * development. Values are JSON.
 */
import fs from 'fs/promises';
import path from 'path';
import { kv } from '@vercel/kv';
import { Redis as IoRedis } from 'ioredis';
import { storageKind } from '@/lib/waitlist/store';

let redisClient: IoRedis | null = null;
function redis(): IoRedis {
  if (!redisClient) {
    redisClient = new IoRedis(process.env['REDIS_URL'] || '', {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableAutoPipelining: true,
    });
  }
  return redisClient;
}

// ---- file backend (development only) ----

type FileDB = { kv: Record<string, unknown>; hash: Record<string, Record<string, unknown>>; list: Record<string, unknown[]> };

const dbFile = () => path.join(process.cwd(), '.data', 'console.json');
let fileQueue: Promise<unknown> = Promise.resolve();

async function readDB(): Promise<FileDB> {
  try {
    return JSON.parse(await fs.readFile(dbFile(), 'utf-8')) as FileDB;
  } catch (e: any) {
    if (e?.code === 'ENOENT') return { kv: {}, hash: {}, list: {} };
    throw e;
  }
}

/** Serialises file access within the process; the file backend is for one dev server. */
function withDB<T>(fn: (db: FileDB) => T | Promise<T>, write: boolean): Promise<T> {
  const run = fileQueue.then(async () => {
    const db = await readDB();
    const out = await fn(db);
    if (write) {
      await fs.mkdir(path.dirname(dbFile()), { recursive: true });
      const tmp = dbFile() + '.tmp';
      await fs.writeFile(tmp, JSON.stringify(db), 'utf-8');
      await fs.rename(tmp, dbFile());
    }
    return out;
  });
  fileQueue = run.catch(() => undefined);
  return run;
}

const parse = <T>(v: unknown): T | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') {
    try {
      return JSON.parse(v) as T;
    } catch {
      return v as T;
    }
  }
  return v as T;
};

export async function get<T>(key: string): Promise<T | null> {
  switch (storageKind()) {
    case 'kv':
      return parse<T>(await kv.get(key));
    case 'redis':
      return parse<T>(await redis().get(key));
    default:
      return withDB((db) => (db.kv[key] as T) ?? null, false);
  }
}

export async function set(key: string, value: unknown): Promise<void> {
  const s = JSON.stringify(value);
  switch (storageKind()) {
    case 'kv':
      await kv.set(key, s);
      return;
    case 'redis':
      await redis().set(key, s);
      return;
    default:
      await withDB((db) => void (db.kv[key] = value), true);
  }
}

export async function del(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  switch (storageKind()) {
    case 'kv':
      await kv.del(...keys);
      return;
    case 'redis':
      await redis().del(...keys);
      return;
    default:
      await withDB((db) => {
        for (const k of keys) {
          delete db.kv[k];
          delete db.hash[k];
          delete db.list[k];
        }
      }, true);
  }
}

export async function hgetall<T>(key: string): Promise<Record<string, T>> {
  const out: Record<string, T> = {};
  switch (storageKind()) {
    case 'kv': {
      const all = (await kv.hgetall<Record<string, unknown>>(key)) ?? {};
      for (const [k, v] of Object.entries(all)) out[k] = parse<T>(v) as T;
      return out;
    }
    case 'redis': {
      const all = await redis().hgetall(key);
      for (const [k, v] of Object.entries(all)) out[k] = parse<T>(v) as T;
      return out;
    }
    default:
      return withDB((db) => ({ ...((db.hash[key] as Record<string, T>) ?? {}) }), false);
  }
}

export async function hset(key: string, field: string, value: unknown): Promise<void> {
  const s = JSON.stringify(value);
  switch (storageKind()) {
    case 'kv':
      await kv.hset(key, { [field]: s });
      return;
    case 'redis':
      await redis().hset(key, field, s);
      return;
    default:
      await withDB((db) => void ((db.hash[key] ??= {})[field] = value), true);
  }
}

export async function hdel(key: string, field: string): Promise<void> {
  switch (storageKind()) {
    case 'kv':
      await kv.hdel(key, field);
      return;
    case 'redis':
      await redis().hdel(key, field);
      return;
    default:
      await withDB((db) => void delete (db.hash[key] ?? {})[field], true);
  }
}

/** Adds to the front of a list and keeps only the newest `cap` entries. */
export async function push(key: string, value: unknown, cap: number): Promise<void> {
  const s = JSON.stringify(value);
  switch (storageKind()) {
    case 'kv':
      await kv.lpush(key, s);
      await kv.ltrim(key, 0, cap - 1);
      return;
    case 'redis':
      await redis().multi().lpush(key, s).ltrim(key, 0, cap - 1).exec();
      return;
    default:
      await withDB((db) => {
        const l = (db.list[key] ??= []);
        l.unshift(value);
        l.length = Math.min(l.length, cap);
      }, true);
  }
}

/** Adds 1 to a counter that resets `ttlSec` after its first increment; returns the new count. */
export async function incr(key: string, ttlSec: number): Promise<number> {
  switch (storageKind()) {
    case 'kv': {
      const n = await kv.incr(key);
      if (n === 1) await kv.expire(key, ttlSec);
      return n;
    }
    case 'redis': {
      const [[, n]] = (await redis().multi().incr(key).expire(key, ttlSec, 'NX').exec()) as [[unknown, number]];
      return n;
    }
    default:
      return withDB((db) => {
        const cur = db.kv[key] as { n: number; until: number } | undefined;
        const now = Date.now();
        const next = !cur || cur.until < now ? { n: 1, until: now + ttlSec * 1000 } : { n: cur.n + 1, until: cur.until };
        db.kv[key] = next;
        return next.n;
      }, true);
  }
}

/** Sets a value that expires after `ttlSec`. */
export async function setex(key: string, value: unknown, ttlSec: number): Promise<void> {
  const s = JSON.stringify(value);
  switch (storageKind()) {
    case 'kv':
      await kv.set(key, s, { ex: ttlSec });
      return;
    case 'redis':
      await redis().set(key, s, 'EX', ttlSec);
      return;
    default:
      await withDB((db) => void (db.kv[key] = { __exp: Date.now() + ttlSec * 1000, v: value }), true);
  }
}

/** Reads a value written by setex; null once it has expired. */
export async function getex<T>(key: string): Promise<T | null> {
  if (storageKind() !== 'file') return get<T>(key);
  return withDB((db) => {
    const e = db.kv[key] as { __exp: number; v: T } | undefined;
    return e && e.__exp > Date.now() ? e.v : null;
  }, false);
}

/** Newest first. */
export async function range<T>(key: string, count: number): Promise<T[]> {
  switch (storageKind()) {
    case 'kv':
      return ((await kv.lrange(key, 0, count - 1)) ?? []).map((v) => parse<T>(v) as T);
    case 'redis':
      return (await redis().lrange(key, 0, count - 1)).map((v) => parse<T>(v) as T);
    default:
      return withDB((db) => ((db.list[key] as T[]) ?? []).slice(0, count), false);
  }
}
