import { randomBytes } from 'node:crypto';
import * as db from '@/lib/console/kv';
import type { Report } from './schema';

/** Shared reports live 180 days. Links are unguessable, and reports are never listed anywhere. */
const TTL = 180 * 24 * 3600;
const PER_WORKSPACE_PER_DAY = 20;

export type Stored = { report: Report; workspace: string; sharedAt: string };

const ALPHABET = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
export function newId(): string {
  const bytes = randomBytes(12);
  let id = '';
  for (let i = 0; i < 12; i++) id += ALPHABET[bytes[i]! % ALPHABET.length];
  return id;
}

export const validId = (id: string) => /^[2-9a-zA-Z]{12}$/.test(id);

export async function overDailyLimit(workspace: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  return (await db.incr(`reportcount:${workspace}:${day}`, 86400)) > PER_WORKSPACE_PER_DAY;
}

export async function saveReport(workspace: string, report: Report): Promise<string> {
  const id = newId();
  await db.setex(`report:${id}`, { report, workspace, sharedAt: new Date().toISOString() } satisfies Stored, TTL);
  return id;
}

export const getReport = (id: string) => (validId(id) ? db.getex<Stored>(`report:${id}`) : Promise.resolve(null));
