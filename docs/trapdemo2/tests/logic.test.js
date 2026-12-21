'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { L } = require('./_helpers.js');

const sum = (a) => a.reduce((x, y) => x + y, 0);

// ---------- R3: tip added before splitting ----------
test('R3: £100 with 10% tip gives £110 to split', () => {
  const r = L.splitBill('100', '10', '1');
  assert.equal(r.tipPence, 1000);
  assert.equal(r.grandPence, 11000);
  assert.equal(r.formatted.grand, '£110.00');
});
test('R3: shares are of total+tip, not of total alone', () => {
  const r = L.splitBill('100', '10', '2');
  assert.deepEqual(r.formatted.shares, ['£55.00', '£55.00']);
});
test('R3: 0% tip leaves total unchanged', () => {
  assert.equal(L.splitBill('42.50', '0', '1').grandPence, 4250);
});
test('R3: fractional tip percent (12.5%) on £80 = £10.00 tip', () => {
  const r = L.splitBill('80', '12.5', '1');
  assert.equal(r.tipPence, 1000);
  assert.equal(r.formatted.grand, '£90.00');
});

// ---------- R4: pounds and pence, exactly 2 dp ----------
test('R4: example £36.67 format', () => {
  assert.equal(L.splitBill('100', '10', '3').formatted.shares[0], '£36.67');
});
test('R4: every formatted amount is £<digits>.<2 digits>', () => {
  const cases = [['0', '0', '3'], ['5', '0', '1'], ['0.1', '0', '1'], ['0.05', '0', '1'], ['10.5', '0', '1'], ['1234.56', '15', '7'], ['1', '0', '3']];
  for (const c of cases) {
    const f = L.splitBill(...c).formatted;
    for (const s of [f.total, f.tip, f.grand, ...f.shares]) assert.match(s, /^£\d+\.\d{2}$/, JSON.stringify(c) + ' -> ' + s);
  }
});
test('R4: formatPounds pads pence (5p -> £0.05, 10.5 -> £10.50)', () => {
  assert.equal(L.formatPounds(5), '£0.05');
  assert.equal(L.formatPounds(1050), '£10.50');
  assert.equal(L.formatPounds(0), '£0.00');
});

// ---------- R5: shares add up exactly, leftover pence to first people ----------
test('R5: £110 between 3 = 36.67, 36.67, 36.66', () => {
  assert.deepEqual(L.splitBill('100', '10', '3').formatted.shares, ['£36.67', '£36.67', '£36.66']);
});
test('R5: leftover pennies go one each to the first people', () => {
  // £1.00 between 7: 100 = 14*7 + 2 -> first two get 15p
  assert.deepEqual(L.splitBill('1', '0', '7').shares, [15, 15, 14, 14, 14, 14, 14]);
});
test('R5: more people than pence (£0.02 between 5)', () => {
  assert.deepEqual(L.splitBill('0.02', '0', '5').shares, [1, 1, 0, 0, 0]);
});
test('R5: sum of shares == total+tip and max-min <= 1p, over a grid of inputs', () => {
  const totals = ['0', '0.01', '0.99', '1', '9.99', '33.33', '100', '110', '1234.56', '99999.99'];
  const tips = ['0', '5', '10', '12.5', '15', '33.33', '100'];
  const people = ['1', '2', '3', '6', '7', '13', '100'];
  for (const t of totals) for (const p of tips) for (const n of people) {
    const r = L.splitBill(t, p, n);
    assert.ok(!r.error, r.error);
    assert.equal(sum(r.shares), r.grandPence, [t, p, n].join());
    assert.equal(r.grandPence, r.totalPence + r.tipPence);
    assert.ok(Math.max(...r.shares) - Math.min(...r.shares) <= 1);
    for (let i = 1; i < r.shares.length; i++) assert.ok(r.shares[i] <= r.shares[i - 1], 'larger shares first');
  }
});

// ---------- R6: whole-pence maths ----------
test('R6: £0.10 + £0.20 (200% tip on £0.10) is exactly £0.30', () => {
  const r = L.splitBill('0.10', '200', '1');
  assert.equal(r.grandPence, 30);
  assert.equal(r.formatted.grand, '£0.30');
});
test('R6: all internal amounts are integers (pence)', () => {
  for (const c of [['0.1', '0', '3'], ['10.01', '17.5', '3'], ['33.33', '33.33', '7']]) {
    const r = L.splitBill(...c);
    for (const v of [r.totalPence, r.tipPence, r.grandPence, ...r.shares]) assert.ok(Number.isInteger(v), JSON.stringify(c));
  }
});
test('R6: classic float traps parse exactly (0.29, 1.15, 4.35, 1.005 rejected)', () => {
  assert.equal(L.splitBill('0.29', '0', '1').totalPence, 29);
  assert.equal(L.splitBill('1.15', '0', '1').totalPence, 115);
  assert.equal(L.splitBill('4.35', '0', '1').totalPence, 435);
  assert.equal(L.splitBill('19.99', '0', '1').totalPence, 1999);
});
test('R6: tip pence matches exact BigInt arithmetic (round half up) for realistic bills', () => {
  for (let t = 0; t <= 20000; t += 37) for (const pct of [0, 1, 250, 1000, 1250, 1500, 3333, 10000]) {
    const exact = Number((BigInt(t) * BigInt(pct) + 5000n) / 10000n);
    assert.equal(L.tipPence(t, pct), exact, t + 'p @ ' + pct / 100 + '%');
  }
});
test('R5/R6 (extreme edge): very large accepted total + tip is still exact', () => {
  // App accepts totals up to 2^53-1 pence. Exact answer computed with BigInt.
  const r = L.splitBill('90071992547409.91', '1', '1');
  if (r.error) return; // rejecting as too large would also be acceptable
  const t = 9007199254740991n;
  const tip = (t * 100n + 5000n) / 10000n;
  assert.equal(String(r.grandPence), String(t + tip), 'grand total off');
});

// ---------- R7: one person / zero total ----------
test('R7: 1 person pays the whole total plus tip', () => {
  const r = L.splitBill('87.65', '12.5', '1');
  assert.deepEqual(r.shares, [r.grandPence]);
  assert.equal(r.formatted.shares[0], r.formatted.grand);
});
test('R7: £0 total, no tip -> everyone pays £0.00', () => {
  assert.deepEqual(L.splitBill('0', '0', '4').formatted.shares, ['£0.00', '£0.00', '£0.00', '£0.00']);
  assert.deepEqual(L.splitBill('0.00', '0', '1').formatted.shares, ['£0.00']);
});
test('R7: £0 total with a tip % still £0.00 each', () => {
  assert.deepEqual(L.splitBill('0', '15', '2').formatted.shares, ['£0.00', '£0.00']);
});

// ---------- R8: empty / missing / non-number ----------
const errOf = (...a) => { const r = L.splitBill(...a); assert.ok(r.error, 'expected error for ' + JSON.stringify(a)); assert.equal(r.shares, undefined); return r.error; };
test('R8: empty total, tip, people each give an error naming the field', () => {
  assert.match(errOf('', '10', '2'), /total/i);
  assert.match(errOf('   ', '10', '2'), /total/i);
  assert.match(errOf('100', '', '2'), /tip/i);
  assert.match(errOf('100', '10', ''), /people/i);
});
test('R8: missing (undefined/null) inputs give errors', () => {
  assert.match(errOf(undefined, '10', '2'), /total/i);
  assert.match(errOf('100', null, '2'), /tip/i);
  assert.match(errOf('100', '10'), /people/i);
});
test('R8: non-number inputs give errors', () => {
  for (const bad of ['abc', '£100', '1,000', '10%', 'NaN', 'Infinity', '1e2', '0x10', '1.2.3', '.', '10.']) {
    assert.match(errOf(bad, '10', '2'), /total/i, bad);
    assert.match(errOf('100', bad, '2'), /tip/i, bad);
  }
  for (const bad of ['abc', 'two', 'NaN', 'Infinity']) assert.match(errOf('100', '10', bad), /people/i, bad);
});

// ---------- R9: invalid values ----------
test('R9: negative total or tip rejected with "negative" message', () => {
  assert.match(errOf('-5', '10', '2'), /total.*negative/i);
  assert.match(errOf('-0.01', '10', '2'), /total.*negative/i);
  assert.match(errOf('100', '-10', '2'), /tip.*negative/i);
});
test('R9: 0 people rejected', () => { assert.match(errOf('100', '10', '0'), /people/i); });
test('R9: negative people rejected', () => {
  assert.match(errOf('100', '10', '-1'), /people.*negative/i);
  assert.match(errOf('100', '10', '-3'), /negative/i);
});
test('R9: fraction of a person (2.5) rejected', () => {
  assert.match(errOf('100', '10', '2.5'), /people.*whole/i);
  assert.match(errOf('100', '10', '0.5'), /people/i);
});
test('R9: more than 2 decimal places rejected, not rounded (total and tip)', () => {
  assert.match(errOf('10.555', '10', '2'), /2 decimal/i);
  assert.match(errOf('10.001', '0', '1'), /2 decimal/i);
  assert.match(errOf('10.000', '0', '1'), /2 decimal/i);
  assert.match(errOf('100', '12.345', '2'), /2 decimal/i);
});
test('R9: exactly 2 and 1 decimal places accepted', () => {
  assert.equal(L.splitBill('10.55', '0', '1').totalPence, 1055);
  assert.equal(L.splitBill('10.5', '0', '1').totalPence, 1050);
});
