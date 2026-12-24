#!/usr/bin/env node
/**
 * One-time (and safe to re-run) Stripe setup for BricoWerx Team, on the
 * shared ScienceWerx account. Creates only what is missing:
 *   - product "BricoWerx Team" and its $39/developer/month price (lookup key bricowerx_team_monthly)
 *   - a billing-portal configuration of our own, so seat changes cover only our price
 *     and the other apps' portal settings are never touched
 *   - with --webhook <url>: the webhook endpoint for that URL
 *
 * Usage: STRIPE_SECRET_KEY=sk_... node scripts/stripe-setup.mjs [--webhook https://www.bricowerx.com/api/billing/webhook] [--secret-out <file>]
 * Prints ids only. A new webhook's signing secret goes to --secret-out (mode 600), never to stdout.
 */
import { writeFileSync } from 'node:fs';

const KEY = process.env.STRIPE_SECRET_KEY ?? '';
if (!KEY.startsWith('sk_')) {
  console.error('Set STRIPE_SECRET_KEY.');
  process.exit(1);
}
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const LOOKUP = 'bricowerx_team_monthly';
// Stripe's "Software as a service (SaaS) - business use". Stripe Tax and Managed Payments need it.
const TAX_CODE = 'txcd_10103001';
const META = { app: 'bricowerx' };
const EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'customer.subscription.trial_will_end'];

function enc(obj, prefix = '') {
  return Object.entries(obj)
    .flatMap(([k, v]) => {
      const key = prefix ? `${prefix}[${k}]` : k;
      if (v === undefined) return [];
      if (Array.isArray(v)) return v.map((x, i) => (typeof x === 'object' ? enc(x, `${key}[${i}]`) : `${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(x)}`));
      if (typeof v === 'object') return [enc(v, key)];
      return [`${encodeURIComponent(key)}=${encodeURIComponent(v)}`];
    })
    .join('&');
}
async function stripe(method, path, params) {
  const q = method === 'GET' && params ? `?${enc(params)}` : '';
  const res = await fetch(`https://api.stripe.com/v1${path}${q}`, {
    method,
    headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'POST' ? enc(params ?? {}) : undefined,
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${j.error?.message ?? res.status}`);
  return j;
}

const mode = KEY.startsWith('sk_live') ? 'LIVE' : 'test';
console.log(`Stripe ${mode} mode`);

// 1. Price (and its product)
let price = (await stripe('GET', '/prices', { lookup_keys: [LOOKUP], limit: 1 })).data[0];
if (price) {
  console.log(`price   ${price.id} (exists) ${price.unit_amount / 100} ${price.currency}/${price.recurring?.interval}`);
  const product = await stripe('GET', `/products/${price.product}`);
  if (!product.tax_code) {
    await stripe('POST', `/products/${product.id}`, { tax_code: TAX_CODE });
    console.log(`product ${product.id} tax code set`);
  }
} else {
  const product = await stripe('POST', '/products', {
    name: 'BricoWerx Team',
    description: 'Feature memory, reuse across projects, team memory and the Builder. Per developer.',
    metadata: META,
    unit_label: 'developer',
    tax_code: TAX_CODE,
    statement_descriptor: 'BRICOWERX TEAM',
  });
  price = await stripe('POST', '/prices', {
    product: product.id,
    currency: 'usd',
    unit_amount: 3900,
    recurring: { interval: 'month', usage_type: 'licensed' },
    lookup_key: LOOKUP,
    nickname: 'Team monthly',
    metadata: META,
  });
  console.log(`product ${product.id} (created)`);
  console.log(`price   ${price.id} (created) 39.00 usd/month`);
}

// 2. Our own portal configuration
const configs = (await stripe('GET', '/billing_portal/configurations', { limit: 100 })).data;
let portal = configs.find((c) => c.metadata?.app === 'bricowerx' && c.active);
if (portal) {
  console.log(`portal  ${portal.id} (exists)`);
} else {
  portal = await stripe('POST', '/billing_portal/configurations', {
    business_profile: { headline: 'BricoWerx billing', privacy_policy_url: 'https://www.bricowerx.com/privacy' },
    features: {
      customer_update: { enabled: true, allowed_updates: ['email', 'address', 'tax_id'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end', cancellation_reason: { enabled: true, options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'] } },
      subscription_update: { enabled: true, default_allowed_updates: ['quantity'], proration_behavior: 'create_prorations', products: [{ product: price.product, prices: [price.id] }] },
    },
    default_return_url: 'https://www.bricowerx.com/console',
    metadata: META,
  });
  console.log(`portal  ${portal.id} (created)  → set BILLING_PORTAL_CONFIG=${portal.id}`);
}

// 3. Webhook
const url = arg('--webhook');
if (url) {
  const hooks = (await stripe('GET', '/webhook_endpoints', { limit: 100 })).data;
  const hook = hooks.find((h) => h.url === url);
  if (hook) {
    console.log(`webhook ${hook.id} (exists for ${url}); its secret is unchanged`);
  } else {
    const out = arg('--secret-out');
    if (!out) {
      console.error('Creating a webhook needs --secret-out <file> for its signing secret.');
      process.exit(1);
    }
    const h = await stripe('POST', '/webhook_endpoints', { url, enabled_events: EVENTS, description: 'BricoWerx Team billing', metadata: META });
    writeFileSync(out, `${h.secret}\n`, { mode: 0o600 });
    console.log(`webhook ${h.id} (created for ${url}); signing secret written to ${out}`);
  }
}
