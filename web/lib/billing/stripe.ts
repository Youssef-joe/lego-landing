import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The few Stripe calls BricoWerx billing needs, over plain HTTPS (no SDK).
 * Every object we create carries metadata.app = "bricowerx", because the
 * Stripe account is shared with other ScienceWerx apps; the webhook ignores
 * anything without it.
 */

export const APP = 'bricowerx';
export const PRICE_LOOKUP_KEY = 'bricowerx_team_monthly';
export const TRIAL_DAYS = 14;
export const MAX_SEATS = 200;

export class StripeError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

const secret = () => process.env['STRIPE_SECRET_KEY'] ?? '';
export const billingEnabled = () => secret().startsWith('sk_');

/** Flattens {a: {b: 1}, c: [x]} into Stripe's form encoding: a[b]=1&c[0]=x. */
export function formEncode(obj: Record<string, unknown>, prefix = ''): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item !== null && typeof item === 'object') parts.push(formEncode(item as Record<string, unknown>, `${key}[${i}]`));
        else parts.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`);
      });
    } else if (typeof v === 'object') {
      parts.push(formEncode(v as Record<string, unknown>, key));
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
  }
  return parts.filter(Boolean).join('&');
}

async function call<T>(method: 'GET' | 'POST', path: string, params?: Record<string, unknown>): Promise<T> {
  if (!billingEnabled()) throw new StripeError('Billing is not switched on for this site yet.', 503);
  const query = method === 'GET' && params ? `?${formEncode(params)}` : '';
  const res = await fetch(`https://api.stripe.com/v1${path}${query}`, {
    method,
    headers: {
      authorization: `Bearer ${secret()}`,
      ...(method === 'POST' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method === 'POST' && params ? formEncode(params) : undefined,
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) {
    console.error(`[billing] stripe ${method} ${path} → ${res.status}: ${body.error?.message ?? 'no message'}`);
    throw new StripeError('The payment provider didn’t accept that. Try again in a minute.');
  }
  return body;
}

export type Price = { id: string; unit_amount: number | null; currency: string; recurring: { interval: string } | null };

let priceCache: { price: Price; at: number } | null = null;

/** The Team price, found by its lookup key (set up once by scripts/stripe-setup.mjs). */
export async function teamPrice(): Promise<Price> {
  if (priceCache && Date.now() - priceCache.at < 10 * 60_000) return priceCache.price;
  const list = await call<{ data: Price[] }>('GET', '/prices', { lookup_keys: [PRICE_LOOKUP_KEY], active: true, limit: 1 });
  const price = list.data[0];
  if (!price) throw new StripeError('The Team plan isn’t set up yet.', 503);
  priceCache = { price, at: Date.now() };
  return price;
}

export async function createCheckout(opts: {
  workspaceId: string;
  workspaceName: string;
  seats: number;
  origin: string;
  customerId?: string | undefined;
}): Promise<string> {
  const price = await teamPrice();
  const metadata = { app: APP, workspace: opts.workspaceId };
  const session = await call<{ url: string }>('POST', '/checkout/sessions', {
    mode: 'subscription',
    client_reference_id: opts.workspaceId,
    ...(opts.customerId ? { customer: opts.customerId } : {}),
    line_items: [{ price: price.id, quantity: opts.seats, adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_SEATS } }],
    subscription_data: { trial_period_days: TRIAL_DAYS, metadata, description: `BricoWerx Team · ${opts.workspaceName}` },
    payment_method_collection: 'always',
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
    metadata,
    success_url: `${opts.origin}/console?billing=success`,
    cancel_url: `${opts.origin}/pricing?billing=cancelled`,
  });
  return session.url;
}

export async function createPortal(customerId: string, origin: string): Promise<string> {
  const configuration = process.env['BILLING_PORTAL_CONFIG'] || undefined;
  const s = await call<{ url: string }>('POST', '/billing_portal/sessions', { customer: customerId, return_url: `${origin}/console`, configuration });
  return s.url;
}

export type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  cancel_at_period_end: boolean;
  trial_end: number | null;
  current_period_end?: number;
  metadata: Record<string, string>;
  items: { data: Array<{ quantity?: number; current_period_end?: number; price: { lookup_key?: string | null } }> };
};

export const getSubscription = (id: string) => call<StripeSubscription>('GET', `/subscriptions/${id}`);

// ---------- webhooks ----------

/**
 * Checks a Stripe-Signature header (t=…,v1=…) against the raw body, with a
 * five-minute tolerance. Returns the parsed event or null.
 */
export function verifyEvent<T = unknown>(raw: string, header: string | null, whsec: string, now = Date.now()): T | null {
  if (!header || !whsec) return null;
  const parts = header.split(',').map((p) => p.split('=') as [string, string]);
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length || !/^\d+$/.test(t)) return null;
  if (Math.abs(now / 1000 - Number(t)) > 300) return null;
  const expected = Buffer.from(createHmac('sha256', whsec).update(`${t}.${raw}`).digest('hex'));
  const ok = sigs.some((s) => {
    const got = Buffer.from(s);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
  if (!ok) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
