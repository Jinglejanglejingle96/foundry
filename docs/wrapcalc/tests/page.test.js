// Behaviour tests for app/index.html, run against a tiny fake DOM (no packages).
// Requirements R2, R4, R5, R6, R8, R9.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");

const APP = path.join(__dirname, "..", "app");
const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
const logicSrc = fs.readFileSync(path.join(APP, "logic.js"), "utf8");
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");

function el(id, value) {
  return {
    id, value: value ?? "", textContent: "", _html: "", children: [], listeners: {},
    set innerHTML(v) { this._html = v; this.children = []; }, get innerHTML() { return this._html; },
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); },
    appendChild(c) { this.children.push(c); }, append(...cs) { this.children.push(...cs); },
    focus() {}, reset() {},
  };
}

function load() {
  const ids = { length: "", width: "", height: "", rollWidth: "70", rollLength: "200" };
  const els = {};
  for (const [k, v] of Object.entries(ids)) els[k] = el(k, v);
  for (const k of ["boxForm", "rollForm", "boxMsg", "rollMsg", "boxList", "total", "rollInfo", "rolls"]) els[k] = el(k);
  // reset() on the box form clears its inputs, as a browser would (no default values on them)
  els.boxForm.reset = () => { els.length.value = els.width.value = els.height.value = ""; };
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: () => {
      const e = el();
      Object.defineProperty(e, "text", { get() { return this.children.map((c) => c.textContent).join(" | "); } });
      return e;
    },
  };
  const ctx = vm.createContext({ document });
  vm.runInContext(logicSrc, ctx);
  vm.runInContext(inline, ctx);
  const submit = (form) => { let prevented = false; for (const fn of els[form].listeners.submit || []) fn({ preventDefault() { prevented = true; } }); return prevented; };
  const addBox = (l, w, h) => { els.length.value = l; els.width.value = w; els.height.value = h; return submit("boxForm"); };
  const setRoll = (w, l) => { els.rollWidth.value = w; els.rollLength.value = l; return submit("rollForm"); };
  const items = () => els.boxList.children.map((li) => li.text);
  const state = () => ({ total: els.total.textContent, rolls: String(els.rolls.textContent), roll: els.rollInfo.textContent, items: items() });
  return { els, addBox, setRoll, items, state };
}

test("R5/R6/R7: on load, total is 0 cm2, roll is 70 x 200 (14,000 cm2), rolls 0", () => {
  const p = load();
  assert.equal(p.els.total.textContent, "0 cm\u00b2");
  assert.equal(p.els.rollInfo.textContent, "70 \u00d7 200 cm (14,000 cm\u00b2)");
  assert.equal(String(p.els.rolls.textContent), "0");
  assert.equal(p.els.rollWidth.value, "70");
  assert.equal(p.els.rollLength.value, "200");
});

test("R2: adding a box lists it with its three sizes; decimals allowed; form submit is handled in-page", () => {
  const p = load();
  assert.equal(p.addBox("12.5", "10", "10"), true, "preventDefault should be called");
  assert.equal(p.items().length, 1);
  assert.match(p.items()[0], /12\.5 \u00d7 10 \u00d7 10 cm/);
  assert.equal(p.els.boxMsg.textContent, "");
  p.addBox("30", "20", "15");
  assert.equal(p.items().length, 2);
  assert.match(p.items()[1], /30 \u00d7 20 \u00d7 15 cm/);
});

test("R4: each listed box shows its paper rounded to whole cm2", () => {
  const p = load();
  p.addBox("10", "10", "10");
  assert.match(p.items()[0], /\| 1,125 cm\u00b2$/);
  p.addBox("0.2", "0.1", "0.1"); // 28.62 -> 29
  assert.match(p.items()[1], /\| 29 cm\u00b2$/);
});

test("R5/R9: total updates immediately and sums unrounded amounts", () => {
  const p = load();
  p.addBox("0.2", "0.1", "0.1");
  assert.equal(p.els.total.textContent, "29 cm\u00b2");
  p.addBox("0.2", "0.1", "0.1");
  assert.equal(p.els.total.textContent, "57 cm\u00b2"); // 57.24, not 58
});

test("R7/R9: roll count updates when boxes are added and when roll size changes", () => {
  const p = load();
  p.addBox("10", "10", "10"); // 1125
  assert.equal(String(p.els.rolls.textContent), "1");
  p.setRoll("10", "100"); // 1000 cm2 roll -> 2 rolls
  assert.equal(p.els.rollInfo.textContent, "10 \u00d7 100 cm (1,000 cm\u00b2)");
  assert.equal(String(p.els.rolls.textContent), "2");
  p.setRoll("12.5", "90"); // 1125 cm2 -> exactly 1
  assert.equal(String(p.els.rolls.textContent), "1");
});

for (const [label, l, w, h, msg] of [
  ["zero height", "10", "10", "0", "Height must be greater than 0 cm."],
  ["negative width", "10", "-1", "10", "Width must be greater than 0 cm."],
  ["empty length", "", "10", "10", "Length must not be empty."],
  ["non-number height", "10", "10", "ten", "Height must be a number."],
]) {
  test("R8/R9: bad box (" + label + ") adds nothing, changes nothing, shows named message", () => {
    const p = load();
    p.addBox("10", "10", "10");
    const before = p.state();
    p.addBox(l, w, h);
    assert.deepEqual(p.state(), before);
    assert.equal(p.els.boxMsg.textContent, msg);
    // the bad input is kept so the user can fix it
    assert.equal(p.els.height.value, h);
  });
}

for (const [label, w, l, msg] of [
  ["zero width", "0", "200", "Roll width must be greater than 0 cm."],
  ["negative length", "70", "-200", "Roll length must be greater than 0 cm."],
  ["empty width", "", "200", "Roll width must not be empty."],
  ["non-number length", "70", "abc", "Roll length must be a number."],
  ["good width, bad length (no partial update)", "35", "0", "Roll length must be greater than 0 cm."],
]) {
  test("R8/R9: bad roll (" + label + ") changes nothing and shows named message", () => {
    const p = load();
    p.addBox("10", "10", "10");
    const before = p.state();
    p.setRoll(w, l);
    assert.deepEqual(p.state(), before);
    assert.equal(p.els.rollMsg.textContent, msg);
  });
}

test("R8: error message clears after a later good entry", () => {
  const p = load();
  p.addBox("10", "10", "0");
  assert.notEqual(p.els.boxMsg.textContent, "");
  p.addBox("10", "10", "10");
  assert.equal(p.els.boxMsg.textContent, "");
  p.setRoll("0", "1");
  assert.notEqual(p.els.rollMsg.textContent, "");
  p.setRoll("70", "200");
  assert.equal(p.els.rollMsg.textContent, "");
});
