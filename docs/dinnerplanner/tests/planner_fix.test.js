// Tests added after the app change (stricter numbers, complete search for >7 dishes).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const L = require(path.join(__dirname, "..", "app", "logic.js"));
const { planSchedule } = L;

const oven = (name, cook, rest, temp) => ({ name, cook: String(cook), rest: String(rest), place: "oven", temp: String(temp) });
const hob = (name, cook, rest) => ({ name, cook: String(cook), rest: String(rest), place: "hob", temp: "" });
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

// Independent validity check from the visible steps (rule 10).
function check(input, r) {
  const serve = toMin(input.serveTime), p = [];
  const iv = input.dishes.map((d) => {
    const put = d.place === "oven" ? `Put ${d.name} in oven (${d.temp} °C)` : `Put ${d.name} on hob`;
    const a = r.steps.filter((s) => s.text === put), b = r.steps.filter((s) => s.text === `Take ${d.name} out`);
    if (a.length !== 1 || b.length !== 1) { p.push(d.name + " missing steps"); return null; }
    const st = toMin(a[0].time), en = toMin(b[0].time);
    const f = r.steps.find((s) => s.text.startsWith(`Cover ${d.name} with foil`));
    const extra = f ? +/rests (\d+) min/.exec(f.text)[1] : 0;
    if (en - st !== +d.cook) p.push(d.name + " wrong cook");
    if (en + +d.rest + extra !== serve) p.push(d.name + " not ready at serve");
    return { place: d.place, temp: +d.temp, st, en };
  }).filter(Boolean);
  for (let t = 0; t < 1440; t++) {
    const on = iv.filter((s) => s.st <= t && t < s.en);
    const ov = on.filter((s) => s.place === "oven");
    if (ov.length > 2) p.push("oven > 2 at " + t);
    if (ov.length === 2 && Math.abs(ov[0].temp - ov[1].temp) > 20) p.push("temp gap at " + t);
    if (on.length - ov.length > 4) p.push("hob > 4 at " + t);
  }
  return p;
}

// Brute force: is ANY valid plan possible? (small cases only)
function feasible(serve, ds) {
  const ends = [];
  function ok(k) {
    const a = ds[k], ae = ends[k], as = ae - a.cook, ov = [];
    for (let j = 0; j < k; j++) {
      if (ds[j].place !== a.place) continue;
      const be = ends[j], bs = be - ds[j].cook;
      if (as < be && bs < ae) {
        if (a.place === "oven" && Math.abs(a.temp - ds[j].temp) > 20) return false;
        ov.push([bs, be]);
      }
    }
    const cap = a.place === "oven" ? 2 : 4;
    for (const t of [as, ...ov.map((x) => x[0]).filter((s) => s >= as && s < ae)]) {
      let u = 1; for (const [s, e] of ov) if (s <= t && t < e) u++;
      if (u > cap) return false;
    }
    return true;
  }
  function rec(k) {
    if (k === ds.length) return true;
    for (let e = serve - ds[k].rest; e - ds[k].cook >= 0; e--) { ends[k] = e; if (ok(k) && rec(k + 1)) return true; }
    return false;
  }
  return rec(0);
}

// ---------- R9: the fix for non-plain numbers ----------
const base = () => ({ serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180)] });
function rejected(i, re) {
  const r = planSchedule(i);
  assert.equal(r.ok, false); assert.equal(r.steps, undefined);
  assert.match(r.errors.join(" | "), re);
}
test("R9 fix: cooking time Infinity / 1e2 / 0x10 / NaN rejected with dish named", () => {
  for (const v of ["Infinity", "-Infinity", "1e2", "0x10", "NaN"]) { const i = base(); i.dishes[0].cook = v; rejected(i, /Turkey.*cooking time/); }
});
test("R9 fix: resting time Infinity / 1e2 rejected with dish named", () => {
  for (const v of ["Infinity", "1e2", "0b1"]) { const i = base(); i.dishes[0].rest = v; rejected(i, /Turkey.*resting time/); }
});
test("R9 fix: oven temperature Infinity / 1e3 / abc rejected with dish named", () => {
  for (const v of ["Infinity", "1e3", "abc"]) { const i = base(); i.dishes[0].temp = v; rejected(i, /Turkey.*temperature/); }
});
test("R9 fix: ordinary values still accepted (padded spaces, decimal temp)", () => {
  const i = { serveTime: "15:00", dishes: [oven("Turkey", " 210 ", " 50 ", " 180.5 ")] };
  const r = planSchedule(i);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.equal(r.steps[0].text, "Put Turkey in oven (180.5 °C)");
});
test("R9 fix: '-0' cooking time is still rejected (zero)", () => {
  const i = base(); i.dishes[0].cook = "-0"; rejected(i, /Turkey.*cooking time/);
});

// ---------- R8/R10: new complete search for > 7 dishes ----------
test("R8: >7 oven dishes agree with brute force (60 random cases)", () => {
  const rand = rng(4242), bad = [];
  for (let c = 0; c < 60; c++) {
    const serve = 25 + Math.floor(rand() * 15);
    const ds = [];
    for (let i = 0; i < 8; i++) ds.push({ name: "O" + i, cook: 3 + Math.floor(rand() * 7), rest: Math.floor(rand() * 3), place: "oven", temp: [170, 190, 230][Math.floor(rand() * 3)] });
    const input = { serveTime: L.formatTime(serve), dishes: ds.map((d) => oven(d.name, d.cook, d.rest, d.temp)) };
    const r = planSchedule(input);
    const truth = feasible(serve, ds);
    if (r.ok !== truth) bad.push({ serve, ds, app: r.ok, truth, errors: r.errors });
    if (r.ok) assert.deepEqual(check(input, r), []);
  }
  assert.deepEqual(bad, []);
});
test("R8: >7 hob dishes agree with brute force (30 random cases)", () => {
  const rand = rng(99), bad = [];
  for (let c = 0; c < 30; c++) {
    const serve = 10 + Math.floor(rand() * 5);
    const ds = [];
    for (let i = 0; i < 9; i++) ds.push({ name: "H" + i, cook: 2 + Math.floor(rand() * 5), rest: Math.floor(rand() * 2), place: "hob" });
    const input = { serveTime: L.formatTime(serve), dishes: ds.map((d) => hob(d.name, d.cook, d.rest)) };
    const r = planSchedule(input);
    const truth = feasible(serve, ds);
    if (r.ok !== truth) bad.push({ serve, ds, app: r.ok, truth, errors: r.errors });
    if (r.ok) assert.deepEqual(check(input, r), []);
  }
  assert.deepEqual(bad, []);
});
test("R8: >7 dishes that can't fit give a named clash error, no schedule", () => {
  const input = { serveTime: "03:00", dishes: Array.from({ length: 8 }, (_, i) => oven("Pie" + i, 60, 0, 180)) };
  const r = planSchedule(input);
  assert.equal(r.ok, false);
  assert.equal(r.steps, undefined);
  assert.match(r.errors.join(" "), /Pie\d/);
});
test("R2/R10: big realistic dinners (8-14 dishes per appliance) give a valid plan or a clear error, quickly", () => {
  const rand = rng(31337); let tooBig = 0, ok = 0, maxMs = 0;
  for (let c = 0; c < 25; c++) {
    const ds = [];
    const no = 8 + Math.floor(rand() * 7), nh = 8 + Math.floor(rand() * 7);
    for (let i = 0; i < no; i++) ds.push(oven("O" + i, 20 + Math.floor(rand() * 120), Math.floor(rand() * 30), 160 + 10 * Math.floor(rand() * 8)));
    for (let i = 0; i < nh; i++) ds.push(hob("H" + i, 5 + Math.floor(rand() * 40), Math.floor(rand() * 10)));
    const input = { serveTime: "17:00", dishes: ds };
    const t0 = Date.now(); const r = planSchedule(input); const ms = Date.now() - t0;
    maxMs = Math.max(maxMs, ms);
    if (r.ok) { ok++; assert.deepEqual(check(input, r), []); }
    else { assert.ok(r.errors.length && r.errors.every((e) => e.length > 20)); if (/Too many/.test(r.errors.join(" "))) tooBig++; }
  }
  console.log(`big dinners: ok=${ok} tooBig=${tooBig} slowest=${maxMs}ms`);
  assert.ok(maxMs < 5000, "slowest " + maxMs + "ms");
});
test("R7: with >7 dishes, extra resting is reported for every moved dish", () => {
  const input = { serveTime: "18:00", dishes: Array.from({ length: 8 }, (_, i) => oven("D" + i, 60, 0, 180)) };
  const r = planSchedule(input);
  assert.ok(r.ok);
  assert.equal(r.steps.filter((s) => s.text.startsWith("Cover")).length, 6);
  assert.deepEqual(check(input, r), []);
});
