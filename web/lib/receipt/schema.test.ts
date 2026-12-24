import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, parseReceipt, ReceiptInvalid } from './schema';

export const sampleReceipt = () => ({
  schema: 1,
  generatedAt: '2026-12-24T18:00:00Z',
  tool: 'brico 0.3.1',
  anonymized: false,
  feature: { id: 'acme/team-invites', name: 'team-invites', title: 'Team invitations', summary: 'Invite members by email' },
  origin: 'acme',
  target: 'globex',
  at: '2026-12-24T17:58:00Z',
  seconds: 134.2,
  applied: { files: 9, lines: 812, unchanged: 7, rewrites: 14, packages: 1, env: 2 },
  checks: [
    { name: 'install', passed: true, seconds: 20 },
    { name: 'typecheck', passed: true, seconds: 31.5 },
    { name: 'build', passed: true, seconds: 70 },
  ],
  manual: 2,
  landed: true,
  assumptions: { locPerHour: 20, hourlyRate: 75, currency: 'usd' },
  hoursSaved: 9999,
  costSaved: 9999,
});

test('a valid receipt is kept, and savings are worked out here, not taken from the CLI', () => {
  const r = parseReceipt(sampleReceipt());
  assert.equal(r.hoursSaved, 40.6); // 812 / 20
  assert.equal(r.costSaved, 3045);
  assert.equal(r.assumptions.currency, 'USD');
  assert.equal(r.verified, true);
  assert.equal(r.checks[1]!.errors, 0);
  assert.equal(r.feature.title, 'Team invitations');
});

test('verified needs at least one check and every check passing', () => {
  const failing = sampleReceipt();
  failing.checks[2] = { name: 'build', passed: false, seconds: 3 };
  assert.equal(parseReceipt(failing).verified, false);
  assert.equal(parseReceipt({ ...sampleReceipt(), checks: [] }).verified, false);
});

test('unknown fields are dropped and check output never stored', () => {
  const raw: any = sampleReceipt();
  raw.checks[0].output = 'src/secret.ts(1,1): error';
  raw.patch = 'diff --git';
  const r: any = parseReceipt(raw);
  assert.equal(r.patch, undefined);
  assert.equal(r.checks[0].output, undefined);
});

test('bad receipts are rejected', () => {
  const bad: Array<[string, (r: any) => void]> = [
    ['schema', (r) => (r.schema = 2)],
    ['currency', (r) => (r.assumptions.currency = 'dollars')],
    ['locPerHour', (r) => (r.assumptions.locPerHour = 0)],
    ['date', (r) => (r.at = 'yesterday')],
    ['unchanged', (r) => (r.applied.unchanged = 10)],
    ['checks', (r) => (r.checks = Array.from({ length: 21 }, () => ({ name: 'x', passed: true })))],
    ['origin', (r) => delete r.origin],
  ];
  for (const [what, mutate] of bad) {
    const r = sampleReceipt();
    mutate(r);
    assert.throws(() => parseReceipt(r), ReceiptInvalid, what);
  }
});

test('duration', () => {
  assert.equal(duration(48.4), '48 s');
  assert.equal(duration(134), '2 min 14 s');
  assert.equal(duration(120), '2 min');
});
