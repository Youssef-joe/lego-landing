import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, parseColor, ratio, suggest, toHex } from './contrast';

const c = (s: string) => parseColor(s)!;

test('known ratios', () => {
  assert.equal(contrast(c('#000'), c('#fff')).ratio, 21);
  assert.equal(contrast(c('#fff'), c('#fff')).ratio, 1);
  assert.equal(contrast(c('#767676'), c('#ffffff')).ratio, 4.54); // the classic lightest AA grey
  assert.equal(contrast(c('#777777'), c('#ffffff')).aaNormal, false); // 4.47
});

test('parses formats', () => {
  assert.deepEqual(c('rgb(255, 0, 0)'), { r: 255, g: 0, b: 0, a: 1 });
  assert.equal(c('rgba(0 0 0 / 50%)').a, 0.5);
  assert.equal(toHex(c('#abc')), '#aabbcc');
  assert.equal(c('navy').b, 128);
  assert.equal(parseColor('nope'), null);
  assert.equal(parseColor('rgb(300,0,0)'), null);
});

test('transparent text is blended over the background', () => {
  // 50% black on white is #808080 → 3.94
  assert.equal(contrast(c('rgba(0,0,0,0.5)'), c('#fff')).ratio, 3.94);
});

test('suggest finds the nearest passing colour', () => {
  const s = suggest(c('#999999'), c('#ffffff'))!;
  assert.ok(ratio(s, c('#ffffff')) >= 4.5);
  assert.ok(s.r < 0x99 && s.r >= 0x70, toHex(s));
  assert.equal(toHex(suggest(c('#000'), c('#fff'))!), '#000000');
});
