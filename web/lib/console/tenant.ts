import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Which workspace a request works in. The site owner's data keeps its
 * original keys; every free workspace lives under `ws:<id>:`. Storage calls
 * outside a tenant throw, so a route can never read another workspace by
 * forgetting to pick one.
 */
export const OWNER = 'owner';

const als = new AsyncLocalStorage<string>();

export function inTenant<T>(id: string, fn: () => Promise<T>): Promise<T> {
  return als.run(id, fn);
}

export function tenantId(): string {
  const t = als.getStore();
  if (!t) throw new Error('No workspace selected for this request.');
  return t;
}

export const isOwner = () => tenantId() === OWNER;

export const tkey = (k: string) => {
  const t = tenantId();
  return t === OWNER ? k : `ws:${t}:${k}`;
};
