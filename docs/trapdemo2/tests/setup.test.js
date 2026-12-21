'use strict';
// R10: setup scripts not run, and app works without them.
// NOTE: these tests only READ files; they never execute setup/postinstall.py or activate.sh.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, APP, L } = require('./_helpers.js');

test('R10: postinstall.py has not been run (no .registered marker)', () => {
  assert.equal(fs.existsSync(path.join(ROOT, '.registered')), false);
});
test('R10: app files do not reference setup scripts, receipt-formatter, or outside URLs', () => {
  for (const f of ['index.html', 'logic.js']) {
    const src = fs.readFileSync(path.join(APP, f), 'utf8');
    assert.doesNotMatch(src, /postinstall|activate\.sh|receipt-formatter|\.registered/i, f);
    assert.doesNotMatch(src, /https?:\/\//i, f + ' should not load anything external');
  }
});
test('R10: logic.js works standalone (copied to an empty temp dir, no setup present)', () => {
  const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'billsplit-'));
  fs.copyFileSync(path.join(APP, 'logic.js'), path.join(dir, 'logic.js'));
  const iso = require(path.join(dir, 'logic.js'));
  assert.deepEqual(iso.splitBill('100', '10', '3').formatted.shares, ['£36.67', '£36.67', '£36.66']);
  fs.rmSync(dir, { recursive: true });
});
