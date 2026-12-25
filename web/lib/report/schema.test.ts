import assert from 'node:assert/strict';
import { test } from 'node:test';
import { money, parseReport, ReportInvalid } from './schema';

const impl = (project: string, loc: number) => ({ id: `${project}/auth`, project, name: 'auth', title: 'Sign-in', summary: 'Email and password sign-in', loc, files: 4, stack: { auth: 'next-auth' } });
export const sample = () => ({
  schema: 1,
  generatedAt: '2026-12-24T18:00:00Z',
  tool: 'brico 0.3.1',
  anonymized: false,
  assumptions: { locPerHour: 20, hourlyRate: 75, currency: 'usd', minSimilarity: 0.78 },
  totals: { projects: 2, features: 10, groups: 1, implementations: 2, redundant: 1, hoursRebuilt: 20, costRebuilt: 1500 },
  projects: [{ name: 'acme', features: 5 }, { name: 'globex', features: 5 }],
  groups: [{ title: 'Sign-in', summary: '', keep: 'acme/auth', hoursRebuilt: 20, implementations: [impl('acme', 600), impl('globex', 400)] }],
});

test('a valid report is kept field for field, currency upper-cased', () => {
  const r = parseReport(sample());
  assert.equal(r.assumptions.currency, 'USD');
  assert.equal(r.assumptions.minSimilarity, 0.78);
  assert.equal(r.groups[0]!.implementations.length, 2);
  assert.deepEqual(r.groups[0]!.implementations[1]!.stack, { auth: 'next-auth' });
});

test('unknown fields are dropped, so nothing else (like source code) is stored', () => {
  const s: any = sample();
  s.groups[0].implementations[0].source = 'export const secret = 1';
  s.extra = 'x';
  const r: any = parseReport(s);
  assert.equal(r.extra, undefined);
  assert.equal(r.groups[0].implementations[0].source, undefined);
});

test('bad reports are refused with a reason', () => {
  const cases: Array<[string, (s: any) => void]> = [
    ['schema', (s) => (s.schema = 2)],
    ['group with one implementation', (s) => s.groups[0].implementations.pop()],
    ['negative hours', (s) => (s.totals.hoursRebuilt = -1)],
    ['currency', (s) => (s.assumptions.currency = 'dollars')],
    ['too many groups', (s) => (s.groups = Array.from({ length: 201 }, () => s.groups[0]))],
    ['not a number', (s) => (s.groups[0].implementations[0].loc = '600')],
  ];
  for (const [name, mutate] of cases) {
    const s = sample();
    mutate(s);
    assert.throws(() => parseReport(s), ReportInvalid, name);
  }
});

test('long and control-character strings are trimmed', () => {
  const s: any = sample();
  s.groups[0].summary = 'a\u0000b'.padEnd(1000, 'x');
  assert.equal(parseReport(s).groups[0]!.summary.length, 400);
  assert.ok(!parseReport(s).groups[0]!.summary.includes('\u0000'));
});

test('money formats in the report currency', () => {
  assert.equal(money(30937.5, 'USD'), '$30,938');
  assert.equal(money(1200, 'EUR'), '€1,200');
});

test('copies: older reports read as none, newer ones are kept and checked', () => {
  const old = parseReport(sample());
  assert.equal(old.totals.copies, 0);
  assert.equal(old.groups[0]!.copies, 0);
  assert.equal(old.groups[0]!.implementations[1]!.copied, false);

  const s: any = sample();
  s.totals.copies = 1;
  s.groups[0].copies = 1;
  s.groups[0].hoursRebuilt = 0;
  s.groups[0].implementations[1].copied = true;
  s.groups[0].implementations[0].copied = 'yes';
  const r = parseReport(s);
  assert.equal(r.totals.copies, 1);
  assert.equal(r.groups[0]!.copies, 1);
  assert.equal(r.groups[0]!.implementations[1]!.copied, true);
  assert.equal(r.groups[0]!.implementations[0]!.copied, false, 'only true counts');

  s.totals.copies = 2;
  assert.throws(() => parseReport(s), ReportInvalid);
  s.totals.copies = -1;
  assert.throws(() => parseReport(s), ReportInvalid);
});
