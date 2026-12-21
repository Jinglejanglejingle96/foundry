'use strict';
// Tests for the limits fix (R5/R6 exactness at large values; R9-style rejection with clear messages).
const test = require('node:test');
const assert = require('node:assert/strict');
const { L, submitPage } = require('./_helpers.js');
const sum = (a) => a.reduce((x, y) => x + y, 0);
const big = (t, pct) => { const T = BigInt(t), tip = (T * BigInt(pct) + 5000n) / 10000n; return { tip, grand: T + tip }; };

test('Limits: largest allowed total (£10,000,000.00) is accepted', () => {
  const r = L.splitBill('10000000.00', '0', '1');
  assert.ok(!r.error, r.error);
  assert.equal(r.formatted.grand, '£10000000.00');
});
test('Limits: total 1p over the max is rejected with a clear message, not rounded', () => {
  const r = L.splitBill('10000000.01', '0', '1');
  assert.match(r.error || '', /total.*at most.*£10000000\.00/i);
  assert.equal(r.shares, undefined);
});
test('Limits: tip of 1000% accepted, 1000.01% rejected', () => {
  assert.ok(!L.splitBill('100', '1000', '1').error);
  assert.match(L.splitBill('100', '1000.01', '1').error || '', /tip.*at most.*1000%/i);
});
test('Limits: 1000 people accepted, 1001 and 10000 rejected', () => {
  const r = L.splitBill('100', '10', '1000');
  assert.ok(!r.error, r.error);
  assert.equal(r.shares.length, 1000);
  assert.equal(sum(r.shares), 11000);
  assert.match(L.splitBill('100', '10', '1001').error || '', /people.*at most 1000/i);
  assert.match(L.splitBill('100', '10', '10000').error || '', /people.*at most 1000/i);
  assert.match(L.splitBill('100', '10', '99999999999999999999').error || '', /people/i);
});
test('Limits: leading zeros in people are handled (0003 -> 3)', () => {
  assert.equal(L.splitBill('100', '10', '0003').shares.length, 3);
});
test('R5/R6: exact at the largest allowed values (max total, max tip, odd totals) vs BigInt', () => {
  const totals = [L.MAX_TOTAL_PENCE, L.MAX_TOTAL_PENCE - 1, 999999999, 987654321, 123456789];
  const tips = [L.MAX_TIP_HUNDREDTHS, 99999, 3333, 1250, 1, 0];
  for (const t of totals) for (const pct of tips) {
    const raw = (t / 100).toFixed(2), tipRaw = (pct / 100).toFixed(2);
    const r = L.splitBill(raw, tipRaw, '7');
    assert.ok(!r.error, raw + ' ' + tipRaw + ': ' + r.error);
    const e = big(t, pct);
    assert.equal(String(r.tipPence), String(e.tip), raw + ' @ ' + tipRaw);
    assert.equal(String(r.grandPence), String(e.grand), raw + ' @ ' + tipRaw);
    assert.equal(sum(r.shares), r.grandPence);
  }
});
test('R9: old overflow input (£90 trillion) is now rejected, not mis-calculated', () => {
  const r = L.splitBill('90071992547409.91', '1', '1');
  assert.match(r.error || '', /at most/i);
});
test('Limits: over-limit inputs show an error on the page and no result', () => {
  for (const args of [['10000000.01', '0', '1'], ['100', '1000.01', '1'], ['100', '10', '1001']]) {
    const r = submitPage(...args);
    assert.equal(r.errors.length, 1, JSON.stringify(args));
    assert.doesNotMatch(r.text, /pays/);
  }
});
test('R8/R9 regression: people messages still right after parsePeople rewrite', () => {
  assert.match(L.splitBill('100', '10', '-1').error, /negative/i);
  assert.match(L.splitBill('100', '10', '2.5').error, /whole number.*fraction/i);
  assert.match(L.splitBill('100', '10', '0').error, /at least 1/i);
  for (const bad of ['abc', '1e2', '0x10', '+3', 'Infinity']) assert.match(L.splitBill('100', '10', bad).error || '', /people/i, bad);
});
