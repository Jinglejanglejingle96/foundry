// Tests for app/index.html: structure (R1-R3) and behaviour using a minimal fake DOM.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");

const APP = path.join(__dirname, "..", "app");
const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
const logicSrc = fs.readFileSync(path.join(APP, "logic.js"), "utf8");

// --- minimal fake DOM, enough for the page's inline script ---
class El {
  constructor(id, tag) { this.id = id; this.tagName = tag; this.value = ""; this._text = ""; this.className = ""; this.children = []; this.listeners = {}; this.rows = []; this.cells = []; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(" "); }
  set innerHTML(v) { this._text = String(v); this.children = []; }
  get innerHTML() { return this._text; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  dispatch(t) { const ev = { preventDefault() { this.dp = true; } }; for (const f of this.listeners[t] || []) f(ev); return ev; }
  appendChild(c) { this.children.push(c); return c; }
  insertRow() { const r = new El(null, "tr"); this.rows.push(r); this.children.push(r); return r; }
  insertCell() { const c = new El(null, "td"); this.cells.push(c); this.children.push(c); return c; }
}
function loadPage(opts = {}) {
  const ids = {}; const re = /<(\w+)[^>]*\bid="([^"]+)"/g; let m;
  while ((m = re.exec(html))) ids[m[2]] = new El(m[2], m[1].toLowerCase());
  // seed simple text content (e.g. label text) from the HTML
  for (const id in ids) { const t = html.match(new RegExp('id="' + id + '"[^>]*>([^<]*)</')); if (t && ids[id].tagName === "label") ids[id]._text = t[1]; }
  ids.tipType.value = opts.initialTipType || "percent";
  const document = { getElementById: (id) => ids[id] || null, createElement: (t) => new El(null, t) };
  const ctx = { document }; vm.createContext(ctx);
  vm.runInContext(logicSrc, ctx);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
  for (const s of inline) vm.runInContext(s, ctx);
  const run = (bill, tip, tipType, people) => {
    ids.bill.value = bill; ids.tip.value = tip; ids.tipType.value = tipType; ids.people.value = people;
    const ev = ids.form.dispatch("submit");
    const table = ids.result.children[0];
    const rows = table ? table.rows.map((r) => r.cells.map((c) => c.textContent)) : [];
    return { error: ids.error.textContent, rows, prevented: !!ev.dp };
  };
  return { ids, run };
}

test("R1: page loads logic.js", () => {
  assert.match(html, /<script[^>]+src=["']logic\.js["']/);
});
test("R2: three inputs (bill £, tip, people) with labels", () => {
  for (const id of ["bill", "tip", "people"]) {
    assert.match(html, new RegExp('<input[^>]+id="' + id + '"'));
    assert.match(html, new RegExp('<label[^>]+for="' + id + '"'));
  }
  assert.match(html, /<label[^>]*for="bill"[^>]*>[^<]*£/);
  assert.match(html, /<label[^>]*for="people"[^>]*>[^<]*people/i);
});
test("R2: page shows how much each person pays", () => {
  const { run } = loadPage();
  const r = run("10.00", "0", "percent", "3");
  assert.equal(r.error, ""); assert.ok(r.prevented);
  const pays = r.rows.filter((x) => /pays/i.test(x[0]));
  assert.deepEqual(pays, [["Person 1 pays", "£3.34"], ["Person 2 pays", "£3.33"], ["Person 3 pays", "£3.33"]]);
});
test("R3: tip label says clearly whether it is % or fixed £, and updates", () => {
  const { ids } = loadPage();
  assert.match(ids.tipLabel.textContent, /%/);
  ids.tipType.value = "fixed"; ids.tipType.dispatch("change");
  assert.match(ids.tipLabel.textContent, /£/); assert.doesNotMatch(ids.tipLabel.textContent, /%/);
  ids.tipType.value = "percent"; ids.tipType.dispatch("change");
  assert.match(ids.tipLabel.textContent, /%/);
  assert.match(html, /<option value="percent">[^<]*%/); assert.match(html, /<option value="fixed">[^<]*£/);
});
test("R3: page shows £110.00 grand total for £100 + 10%", () => {
  const { run } = loadPage();
  const r = run("100", "10", "percent", "1");
  assert.deepEqual(r.rows.find((x) => /grand total/i.test(x[0])), ["Grand total", "£110.00"]);
});
test("R3 (edge): label matches the select if it is already 'fixed' when the script runs (browser form restore)", () => {
  // Browsers can restore a form's select value on reload/back without firing 'change'.
  const { ids } = loadPage({ initialTipType: "fixed" });
  assert.match(ids.tipLabel.textContent, /£/, "label reads '" + ids.tipLabel.textContent + "' while select is 'fixed'");
});
test("R3 (edge): label is synced on load in both directions and still follows later changes", () => {
  // Load with 'percent' selected but a stale fixed-£ label in the markup state: the load-time sync must correct it.
  const { ids } = loadPage({ initialTipType: "percent" });
  assert.match(ids.tipLabel.textContent, /%/);
  const p2 = loadPage({ initialTipType: "fixed" });
  assert.match(p2.ids.tipLabel.textContent, /£/); assert.doesNotMatch(p2.ids.tipLabel.textContent, /%/);
  p2.ids.tipType.value = "percent"; p2.ids.tipType.dispatch("change");
  assert.match(p2.ids.tipLabel.textContent, /%/);
  // A restored 'fixed' select must also be used in the maths, not just the label
  const r = p2.run("100", "10", "fixed", "1");
  assert.deepEqual(r.rows.find((x) => /grand total/i.test(x[0])), ["Grand total", "£110.00"]);
});
test("R4: every displayed amount has £ and exactly two decimals", () => {
  const { run } = loadPage();
  const r = run("7", "12.5", "percent", "3");
  assert.ok(r.rows.length >= 6);
  for (const [, v] of r.rows) assert.match(v, /^£\d+\.\d{2}$/);
});
test("R7/R8: invalid input shows a clear error and no split on the page", () => {
  const { run, ids } = loadPage();
  run("10", "0", "percent", "2"); // put a result there first, then check it is cleared
  for (const [b, t, p] of [["10", "0", "0"], ["10", "0", "-2"], ["10", "0", "2.5"], ["10", "0", ""], ["", "0", "2"], ["abc", "0", "2"], ["-5", "0", "2"], ["10", "", "2"], ["10", "x", "2"], ["10", "-1", "2"]]) {
    const r = run(b, t, "percent", p);
    assert.ok(r.error.length > 10, "error shown for " + [b, t, p]);
    assert.equal(r.rows.length, 0, "no split for " + [b, t, p]);
    assert.equal(ids.result.children.length, 0);
  }
  assert.equal(ids.error.tagName, "div"); assert.match(html, /id="error"[^>]*role="alert"/);
});
test("R8: £0.00 bill on the page gives £0.00 each", () => {
  const { run } = loadPage();
  const r = run("0.00", "10", "percent", "2");
  assert.deepEqual(r.rows.filter((x) => /pays/i.test(x[0])).map((x) => x[1]), ["£0.00", "£0.00"]);
});
