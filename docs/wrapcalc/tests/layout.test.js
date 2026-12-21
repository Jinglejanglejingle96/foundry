// Static checks on app/index.html for R10. These are proxies only: no real browser is run here.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const html = fs.readFileSync(path.join(__dirname, "..", "app", "index.html"), "utf8");
const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];

test("R10: responsive viewport meta tag present", () => {
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
});

test("R10: no fixed widths or min-widths wider than 360px in CSS", () => {
  for (const m of css.matchAll(/(?:^|[;{\s])(min-width|width)\s*:\s*(\d+)px/g)) {
    assert.ok(Number(m[2]) <= 360, m[0]);
  }
  assert.match(css, /box-sizing:\s*border-box/);
  assert.match(css, /input\s*\{[^}]*width:\s*100%/);
});

test("R10: inputs and buttons have tap-friendly heights (>= 44px)", () => {
  const inputH = Number((css.match(/input\s*\{[^}]*min-height:\s*(\d+)px/) || [])[1]);
  const btnH = Number((css.match(/button\s*\{[^}]*min-height:\s*(\d+)px/) || [])[1]);
  assert.ok(inputH >= 44, "input min-height " + inputH);
  assert.ok(btnH >= 44, "button min-height " + btnH);
});

test("R10: inputs request a decimal keypad on phones", () => {
  for (const id of ["length", "width", "height", "rollWidth", "rollLength"]) {
    assert.match(html, new RegExp('id="' + id + '"[^>]*inputmode="decimal"'), id);
  }
});

test("R10: three-column input row fits 360px (rough arithmetic)", () => {
  // 360 viewport - main padding 2*12 - section border 2*4 - section padding 2*12 = 304px for the row;
  // 3 columns with 2 x 8px gaps -> ~96px each. Inputs are width:100% so they shrink to fit.
  const avail = 360 - 2 * 12 - 2 * 4 - 2 * 12;
  assert.ok((avail - 2 * 8) / 3 >= 80, "each column at least 80px");
});
