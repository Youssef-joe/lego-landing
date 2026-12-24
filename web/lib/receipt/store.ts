import * as db from '@/lib/console/kv';
import { newId, validId } from '@/lib/report/store';
import type { Receipt } from './schema';

/** Shared receipts live 180 days, like shared reports, and are never listed. */
const TTL = 180 * 24 * 3600;
const PER_WORKSPACE_PER_DAY = 50;

export type StoredReceipt = { receipt: Receipt; workspace: string; sharedAt: string };

export async function overReceiptLimit(workspace: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  return (await db.incr(`receiptcount:${workspace}:${day}`, 86400)) > PER_WORKSPACE_PER_DAY;
}

export async function saveReceipt(workspace: string, receipt: Receipt): Promise<string> {
  const id = newId();
  await db.setex(`receipt:${id}`, { receipt, workspace, sharedAt: new Date().toISOString() } satisfies StoredReceipt, TTL);
  return id;
}

export const getReceipt = (id: string) => (validId(id) ? db.getex<StoredReceipt>(`receipt:${id}`) : Promise.resolve(null));
