import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { billingFrom, planOf } from './plan';
import { formEncode, verifyEvent, type StripeSubscription } from './stripe';

const sign = (raw: string, secret: string, t: number) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;

test('formEncode flattens nested objects and arrays the way Stripe expects', () => {
  const s = formEncode({ mode: 'subscription', line_items: [{ price: 'price_1', quantity: 3 }], metadata: { app: 'bricowerx' }, skip: undefined });
  assert.equal(decodeURIComponent(s), 'mode=subscription&line_items[0][price]=price_1&line_items[0][quantity]=3&metadata[app]=bricowerx');
  assert.equal(decodeURIComponent(formEncode({ lookup_keys: ['a', 'b'] })), 'lookup_keys[0]=a&lookup_keys[1]=b');
});

test('verifyEvent accepts a fresh, correctly signed event only', () => {
  const raw = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated' });
  const now = 1_766_000_000_000;
  const t = Math.floor(now / 1000);
  assert.deepEqual(verifyEvent(raw, sign(raw, 'whsec_x', t), 'whsec_x', now), JSON.parse(raw));
  assert.equal(verifyEvent(raw, sign(raw, 'whsec_other', t), 'whsec_x', now), null, 'wrong secret');
  assert.equal(verifyEvent(raw + ' ', sign(raw, 'whsec_x', t), 'whsec_x', now), null, 'tampered body');
  assert.equal(verifyEvent(raw, sign(raw, 'whsec_x', t - 600), 'whsec_x', now), null, 'too old');
  assert.equal(verifyEvent(raw, null, 'whsec_x', now), null, 'no header');
  assert.equal(verifyEvent(raw, sign(raw, 'whsec_x', t), '', now), null, 'no secret configured');
});

const sub = (over: Partial<StripeSubscription> = {}): StripeSubscription => ({
  id: 'sub_1',
  customer: 'cus_1',
  status: 'trialing',
  cancel_at_period_end: false,
  trial_end: 1_767_225_600,
  metadata: { app: 'bricowerx', workspace: 'abcdef123456' },
  items: { data: [{ quantity: 4, current_period_end: 1_767_225_600, price: { lookup_key: 'bricowerx_team_monthly' } }] },
  ...over,
});

test('billingFrom keeps seats, trial and period end (from the item on newer API versions)', () => {
  const b = billingFrom(sub(), new Date('2026-12-24T00:00:00Z'));
  assert.equal(b.seats, 4);
  assert.equal(b.trialEnd, new Date(1_767_225_600_000).toISOString());
  assert.equal(b.periodEnd, new Date(1_767_225_600_000).toISOString());
  const old = billingFrom(sub({ current_period_end: 1_767_225_600, items: { data: [{ quantity: 2, price: {} }] } }));
  assert.equal(old.periodEnd, new Date(1_767_225_600_000).toISOString());
  assert.equal(old.seats, 2);
});

test('planOf: trialing, active and past_due are Team; anything else is Free', () => {
  for (const status of ['trialing', 'active', 'past_due']) assert.equal(planOf(billingFrom(sub({ status }))).plan, 'team', status);
  for (const status of ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused']) assert.equal(planOf(billingFrom(sub({ status }))).plan, 'free', status);
  assert.equal(planOf(null).plan, 'free');
  assert.equal(planOf(billingFrom(sub())).seats, 4);
});
