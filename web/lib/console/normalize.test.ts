import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAccessibility } from '../check/a11y';
import { normalize, ReportError } from './normalize';

test('a site check report becomes an accessibility snapshot only', () => {
  const a = checkAccessibility('<html><body><img src="x.png"><p>Some text that is long enough to be a page body.</p></body></html>');
  const report = {
    finalUrl: 'https://acme.com/',
    checkedAt: '2026-12-11T10:00:00.000Z',
    areas: { seo: { findings: [{ rule: 'SEO001', severity: 'high' }] }, accessibility: { score: 80, findings: a.findings } },
    passed: { accessibility: a.passed },
  };
  const n = normalize(report, '2026-12-11T10:00:05.000Z');
  assert.equal(n.kind, 'scan');
  if (n.kind !== 'scan') return;
  assert.equal(n.name, 'acme.com');
  assert.deepEqual(n.snapshots.map((s) => s.slot), ['accessibility']);
  const snap = n.snapshots[0];
  assert.equal(snap.scannedAt, '2026-12-11T10:00:00.000Z');
  assert.ok(snap.findings.some((f) => f.rule === 'A11Y001' && f.source === 'a11y' && f.category === 'accessibility'));
  // Keyed by rule and page, not by the elements, so triage survives markup changes.
  const f = snap.findings.find((x) => x.rule === 'A11Y001')!;
  assert.equal(f.key, 'a11y|A11Y001|/');
  assert.equal(f.file, '/');
  assert.ok(f.snippet?.includes('x.png'));
});

test('an old site check without accessibility is refused with a reason', () => {
  assert.throws(() => normalize({ finalUrl: 'https://a.com', areas: { seo: {} } }), ReportError);
});
