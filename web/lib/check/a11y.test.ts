import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAccessibility } from './a11y';

const rules = (html: string) => checkAccessibility(html).findings.map((f) => f.rule).sort();

const GOOD = `<!doctype html><html lang="en"><head><title>Acme pricing</title>
<meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body><a href="#main">Skip to main content</a><header><nav><a href="/">Home</a></nav></header>
<main id="main"><h1>Pricing</h1><h2>Plans</h2>
<img src="a.png" alt="Plan comparison chart"><img src="line.png" alt="">
<form><label for="email">Email</label><input id="email" type="email">
<label>Name <input type="text"></label><input type="hidden" name="t">
<button type="submit">Subscribe</button>
<button aria-label="Close"><svg aria-hidden="true"></svg></button></form>
<iframe src="https://maps.example" title="Office map"></iframe>
<video autoplay muted></video></main></body></html>`;

test('a well-built page has no findings', () => {
  const r = checkAccessibility(GOOD);
  assert.deepEqual(r.findings.map((f) => `${f.rule} ${f.message}`), []);
  assert.ok(r.passed.includes('All 2 images have a text alternative'));
  assert.ok(r.passed.includes('Main landmark present, with a skip link'));
});

test('finds the common failures', () => {
  const BAD = `<html><head><meta name="viewport" content="width=device-width, user-scalable=no">
<meta http-equiv="refresh" content="5;url=/x"></head><body>
<div role="banner-x">x</div><h1></h1><h3>Deep</h3>
<img src="logo.png"><a href="/"><img src="home.svg"></a>
<input type="text" placeholder="Search"><button><svg></svg></button>
<iframe src="/v"></iframe><div tabindex="3">x</div>
<div aria-hidden="true"><a href="/x">hidden link</a></div>
<audio autoplay src="a.mp3"></audio>
<label for="d">One</label><input id="d"><input id="d">
<script src="https://cdn.userway.org/widget.js"></script>
<p>Enough text here to count as a real page body for the landmark rule.</p></body></html>`;
  assert.deepEqual(rules(BAD), ['A11Y001', 'A11Y002', 'A11Y003', 'A11Y004', 'A11Y005', 'A11Y006', 'A11Y007', 'A11Y008', 'A11Y010', 'A11Y011', 'A11Y012', 'A11Y013', 'A11Y014', 'A11Y015', 'A11Y017', 'A11Y018', 'A11Y019', 'A11Y020']);
  const img = checkAccessibility(BAD).findings.find((f) => f.rule === 'A11Y001')!;
  assert.equal(img.message, '2 of 2.');
  assert.match(img.why!, /^WCAG 1\.1\.1/);
  assert.equal(img.category, 'accessibility');
});

test('names come from labelledby, alt, title and child text', () => {
  const html = `<html lang="en"><title>t</title><body><main><h1>x</h1>
<span id="lbl">Search the site</span><input aria-labelledby="lbl">
<a href="/"><img src="h.svg" alt="Home"></a><button title="Menu"></button>
<a href="/a"><svg><title>Account</title></svg></a><input type="submit">
</main></body></html>`;
  assert.deepEqual(rules(html), []);
});

test('hidden content is not judged; maximum-scale below 2 blocks zoom', () => {
  assert.deepEqual(rules(`<html lang="en"><title>t</title><body><main><h1>x</h1><div hidden><img src="x"><button></button></div></main></body></html>`), []);
  assert.deepEqual(rules(`<html lang="en"><head><title>t</title><meta name="viewport" content="width=device-width, maximum-scale=1"></head><body><main><h1>x</h1></main></body></html>`), ['A11Y007']);
});

test('an empty app shell is reported as built in the browser', () => {
  assert.deepEqual(rules(`<html lang="en"><title>App</title><body><div id="root"></div><script src="/app.js"></script></body></html>`), ['A11Y000']);
});

test('singular wording', () => {
  const r = checkAccessibility('<html lang="en"><title>t</title><body><main><h1>x</h1><img src="a" alt="A"><a href="/">Home</a><button>Go</button><label>N <input></label></main></body></html>');
  assert.deepEqual(r.passed.slice(0, 4), ['The image has a text alternative', 'The form field has a label', 'The button has a name', 'The link has text']);
});

test('invalid lang code', () => {
  assert.ok(rules(`<html lang="english"><title>t</title><body><main><h1>x</h1></main></body></html>`).includes('A11Y005'));
});
