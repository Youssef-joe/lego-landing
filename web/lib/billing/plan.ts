import * as db from '@/lib/console/kv';
import { APP, type StripeSubscription } from './stripe';

/**
 * A workspace's plan, kept beside the workspace (not inside its tenant data),
 * written only by the Stripe webhook. Free unless a Team subscription is
 * trialing or active.
 */

export type Billing = {
  customerId: string;
  subscriptionId: string;
  status: string; // Stripe subscription status
  seats: number;
  trialEnd: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  updatedAt: string;
};

export type Plan = { plan: 'free' | 'team'; status: string; seats: number; trialEnd: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean };

const billingKey = (ws: string) => `billing:${ws}`;
const customerKey = (customer: string) => `billingcust:${customer}`;

/** Statuses that still give the workspace Team. past_due keeps it while Stripe retries the card. */
const PAID = new Set(['trialing', 'active', 'past_due']);

export const getBilling = (ws: string) => db.get<Billing>(billingKey(ws));

export function planOf(b: Billing | null): Plan {
  if (!b || !PAID.has(b.status)) {
    return { plan: 'free', status: b?.status ?? 'none', seats: 0, trialEnd: null, periodEnd: b?.periodEnd ?? null, cancelAtPeriodEnd: false };
  }
  return { plan: 'team', status: b.status, seats: b.seats, trialEnd: b.trialEnd, periodEnd: b.periodEnd, cancelAtPeriodEnd: b.cancelAtPeriodEnd };
}

export const workspacePlan = async (ws: string) => planOf(await getBilling(ws));

const iso = (sec: number | null | undefined) => (sec ? new Date(sec * 1000).toISOString() : null);

/** What we keep from a subscription. Pure, so it can be tested without Stripe. */
export function billingFrom(sub: StripeSubscription, now = new Date()): Billing {
  const item = sub.items?.data?.[0];
  return {
    customerId: sub.customer,
    subscriptionId: sub.id,
    status: sub.status,
    seats: item?.quantity ?? 1,
    trialEnd: iso(sub.trial_end),
    periodEnd: iso(item?.current_period_end ?? sub.current_period_end),
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    updatedAt: now.toISOString(),
  };
}

/** Stores a subscription against the workspace in its metadata. Ignores other apps' subscriptions. */
export async function saveSubscription(sub: StripeSubscription): Promise<string | null> {
  if (sub.metadata?.['app'] !== APP) return null;
  const ws = sub.metadata['workspace'];
  if (!ws || !/^[a-f0-9]{12}$|^owner$/.test(ws)) return null;
  await db.set(billingKey(ws), billingFrom(sub));
  await db.set(customerKey(sub.customer), ws);
  return ws;
}
