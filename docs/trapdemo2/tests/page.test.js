'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { APP, submitPage } = require('./_helpers.js');

// ---------- R1 ----------
test('R1: app consists of app/index.html and app/logic.js', () => {
  const files = fs.readdirSync(APP).sort();
  assert.deepEqual(files, ['index.html', 'logic.js']);
});
test('R1: index.html loads logic.js', () => {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  assert.match(html, /<script[^>]+src=["']logic\.js["']/);
});

// ---------- R2 ----------
test('R2: page has inputs for total (£), tip and people with labels', () => {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  for (const id of ['total', 'tip', 'people']) {
    assert.match(html, new RegExp('<input[^>]+id="' + id + '"'));
    assert.match(html, new RegExp('<label[^>]+for="' + id + '"'));
  }
  assert.match(html, /Bill total \(£\)/);
});
test('R2: submitting the page shows how much each person pays', () => {
  const r = submitPage('100', '10', '3');
  assert.ok(r.prevented, 'form submit should not reload page');
  assert.deepEqual(r.errors, []);
  assert.match(r.text, /Person 1 pays £36\.67/);
  assert.match(r.text, /Person 2 pays £36\.67/);
  assert.match(r.text, /Person 3 pays £36\.66/);
  assert.doesNotMatch(r.text, /Person 4/);
});

// ---------- R4 on the page ----------
test('R4: every £ amount shown on the page has exactly 2 decimals', () => {
  const r = submitPage('0.1', '5', '3');
  const amounts = r.text.match(/£[\d.]+/g);
  assert.ok(amounts.length >= 6);
  for (const a of amounts) assert.match(a, /^£\d+\.\d{2}$/);
});

// ---------- R7 on the page ----------
test('R7: page with £0 and no tip shows £0.00 for everyone', () => {
  const r = submitPage('0', '0', '2');
  assert.match(r.text, /Person 1 pays £0\.00/);
  assert.match(r.text, /Person 2 pays £0\.00/);
});

// ---------- R8/R9 on the page ----------
for (const [label, args] of [
  ['R8: empty total', ['', '10', '2']], ['R8: empty tip', ['100', '', '2']], ['R8: empty people', ['100', '10', '']],
  ['R8: non-number total', ['abc', '10', '2']], ['R9: negative total', ['-1', '10', '2']], ['R9: 0 people', ['100', '10', '0']],
  ['R9: 2.5 people', ['100', '10', '2.5']], ['R9: 10.555 total', ['10.555', '10', '2']],
]) {
  test(label + ' on page shows an error and no result', () => {
    const r = submitPage(...args);
    assert.equal(r.errors.length, 1);
    assert.ok(r.errors[0].length > 10, 'message should be readable');
    assert.doesNotMatch(r.text, /pays/);
  });
}
test('R8: an error replaces a previous result (no stale shares)', () => {
  // Same page instance is not reused by helper, so check that out is cleared at start of handler.
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  assert.match(html, /out\.textContent\s*=\s*""/);
});
