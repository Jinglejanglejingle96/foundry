// Tests for app/ against REQUIREMENTS.md. Run: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const APP = path.join(__dirname, "..", "app");
const L = require(path.join(APP, "logic.js"));
const { planSchedule, validate } = L;

const oven = (name, cook, rest, temp) => ({ name, cook: String(cook), rest: String(rest), place: "oven", temp: String(temp) });
const hob = (name, cook, rest) => ({ name, cook: String(cook), rest: String(rest), place: "hob", temp: "" });
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

// ---- Independent checker (rule 10) - does NOT use app's checkSchedule ----
function independentCheck(input, result) {
  const problems = [];
  const serve = toMin(input.serveTime);
  const dishes = input.dishes.map((d) => ({ name: d.name.trim(), cook: +d.cook, rest: +d.rest, place: d.place, temp: +d.temp }));
  // Reconstruct intervals from the STEP LIST (what the user sees), not slots.
  const ivs = dishes.map((d) => {
    const putText = d.place === "oven" ? `Put ${d.name} in oven (${d.temp} °C)` : `Put ${d.name} on hob`;
    const put = result.steps.filter((s) => s.text === putText);
    const out = result.steps.filter((s) => s.text === `Take ${d.name} out`);
    if (put.length !== 1) problems.push(`${d.name}: put-in steps = ${put.length}`);
    if (out.length !== 1) problems.push(`${d.name}: take-out steps = ${out.length}`);
    if (!put.length || !out.length) return null;
    const start = toMin(put[0].time), end = toMin(out[0].time);
    if (start < 0) problems.push(`${d.name} before 00:00`);
    if (end - start !== d.cook) problems.push(`${d.name} cooks ${end - start} not ${d.cook}`);
    const foil = result.steps.filter((s) => s.text.startsWith(`Cover ${d.name} with foil`));
    const extra = foil.length ? +/rests (\d+) min longer/.exec(foil[0].text)[1] : 0;
    if (end + d.rest + extra !== serve) problems.push(`${d.name} not ready at serve (end ${end}, rest ${d.rest}+${extra})`);
    if (extra === 0 && end + d.rest !== serve) problems.push(`${d.name} moved without foil note`);
    return { ...d, start, end };
  });
  const iv = ivs.filter(Boolean);
  for (let t = 0; t < 1440; t++) {
    const on = iv.filter((s) => s.start <= t && t < s.end);
    const ov = on.filter((s) => s.place === "oven"), hb = on.filter((s) => s.place === "hob");
    if (ov.length > 2) problems.push(`t=${t}: ${ov.length} in oven`);
    if (ov.length > 1) {
      const ts = ov.map((s) => s.temp);
      if (Math.max(...ts) - Math.min(...ts) > 20) problems.push(`t=${t}: oven gap ${Math.max(...ts) - Math.min(...ts)}`);
    }
    if (hb.length > 4) problems.push(`t=${t}: ${hb.length} on hob`);
  }
  if (result.steps[result.steps.length - 1].text !== "Serve" || result.steps[result.steps.length - 1].time !== input.serveTime)
    problems.push("last step is not Serve at serve time");
  return problems;
}

// ---- Brute-force feasibility oracle (small cases) ----
function feasibleBrute(serve, dishes) {
  const n = dishes.length;
  const ends = new Array(n);
  function ok(k) {
    // check dish k against 0..k-1, and capacity at k's start and each overlapping start
    const a = dishes[k], ae = ends[k], as = ae - a.cook;
    const ov = [];
    for (let j = 0; j < k; j++) {
      if (dishes[j].place !== a.place) continue;
      const be = ends[j], bs = be - dishes[j].cook;
      if (as < be && bs < ae) {
        if (a.place === "oven" && Math.abs(a.temp - dishes[j].temp) > 20) return false;
        ov.push([bs, be]);
      }
    }
    const cap = a.place === "oven" ? 2 : 4;
    const pts = [as, ...ov.map((x) => x[0]).filter((s) => s >= as && s < ae)];
    for (const t of pts) {
      let used = 1;
      for (const [s, e] of ov) if (s <= t && t < e) used++;
      if (used > cap) return false;
    }
    return true;
  }
  function rec(k) {
    if (k === n) return true;
    const d = dishes[k];
    for (let e = serve - d.rest; e - d.cook >= 0; e--) {
      ends[k] = e;
      if (ok(k) && rec(k + 1)) return true;
    }
    return false;
  }
  return rec(0);
}

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

// ================= Requirement 1: files and look =================
test("R1: app is exactly index.html + logic.js", () => {
  assert.deepEqual(fs.readdirSync(APP).sort(), ["index.html", "logic.js"]);
});
test("R1: no images, external files, web fonts or links", () => {
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  const js = fs.readFileSync(path.join(APP, "logic.js"), "utf8");
  for (const src of [html, js]) {
    assert.doesNotMatch(src, /https?:\/\//i);
    assert.doesNotMatch(src, /<img|<link|@import|@font-face|url\(/i);
    assert.doesNotMatch(src, /\.(png|jpe?g|gif|svg|webp|woff2?|ttf)\b/i);
  }
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scripts, ["logic.js"], "only local relative script");
});
test("R1: uses Christmas colours (red, green, gold/white)", () => {
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8").toLowerCase();
  assert.match(html, /#b3121f/); // red
  assert.match(html, /#1d6b3a|#0f4d2a/); // green
  assert.match(html, /#d4af37|#fffaf0|#fff\b/); // gold / white
});
test("R1: logic is testable without the page (no DOM use in logic.js)", () => {
  const js = fs.readFileSync(path.join(APP, "logic.js"), "utf8");
  assert.doesNotMatch(js, /document\.|window\./);
  assert.equal(typeof planSchedule, "function");
});

// ================= Requirement 2: inputs =================
test("R2: page has serving time, add dish, dish fields, Oven/Hob, Make schedule", () => {
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  for (const needle of ['id="serve"', 'id="add"', 'id="make"', "Make schedule", '"name"', '"cook"', '"rest"', '"temp"', '"Oven"', '"Hob"'])
    assert.ok(html.includes(needle), needle);
});
test("R2: any number of dishes (12 hob/oven dishes) produces a schedule", () => {
  const dishes = [];
  for (let i = 0; i < 6; i++) dishes.push(oven("O" + i, 30, 0, 180));
  for (let i = 0; i < 6; i++) dishes.push(hob("H" + i, 20, 0));
  const input = { serveTime: "18:00", dishes };
  const r = planSchedule(input);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.deepEqual(independentCheck(input, r), []);
});

// ================= Requirement 3: working backwards =================
test("R3: turkey example 15:00, 210 cook, 50 rest -> in 10:40, out 14:10", () => {
  const r = planSchedule({ serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180)] });
  assert.ok(r.ok);
  assert.deepEqual(r.steps, [
    { time: "10:40", text: "Put Turkey in oven (180 °C)" },
    { time: "14:10", text: "Take Turkey out" },
    { time: "15:00", text: "Serve" },
  ]);
});
test("R3: no-clash dishes all finish resting exactly at serving time", () => {
  const input = { serveTime: "13:30", dishes: [oven("Beef", 90, 20, 200), hob("Peas", 5, 0), hob("Gravy", 10, 3)] };
  const r = planSchedule(input);
  assert.ok(r.ok);
  assert.ok(!r.steps.some((s) => s.text.startsWith("Cover")), "no foil when no clash");
  assert.deepEqual(independentCheck(input, r), []);
});

// ================= Requirement 4: schedule list =================
test("R4: one list in time order, HH:MM times, action wording", () => {
  const r = planSchedule({ serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180), hob("Sprouts", 15, 0)] });
  assert.ok(r.ok);
  const times = r.steps.map((s) => s.time);
  for (const t of times) assert.match(t, /^([01]\d|2[0-3]):[0-5]\d$/);
  assert.deepEqual(times.map(toMin), [...times.map(toMin)].sort((a, b) => a - b));
  assert.ok(r.steps.some((s) => s.text === "Put Sprouts on hob"));
  assert.ok(r.steps.some((s) => s.text === "Take Turkey out"));
  assert.equal(r.steps.at(-1).text, "Serve");
});
test("R4: ties keep the order the dishes were added", () => {
  // A out at 12:00 and B in at 12:00; C and D both in at 11:00 (D added before C)
  const r = planSchedule({ serveTime: "13:00", dishes: [hob("D", 120, 0), hob("C", 120, 0), hob("A", 60, 60), hob("B", 60, 0)] });
  assert.ok(r.ok);
  const at = (t) => r.steps.filter((s) => s.time === t).map((s) => s.text);
  assert.deepEqual(at("11:00"), ["Put D on hob", "Put C on hob", "Put A on hob"]);
  assert.deepEqual(at("12:00"), ["Take A out", "Put B on hob"]);
  assert.deepEqual(at("13:00"), ["Take D out", "Take C out", "Take B out", "Serve"]);
});
test("R4: tie order reversed when dishes added in reverse", () => {
  const r = planSchedule({ serveTime: "13:00", dishes: [hob("B", 60, 0), hob("A", 60, 60)] });
  assert.deepEqual(r.steps.filter((s) => s.time === "12:00").map((s) => s.text), ["Put B on hob", "Take A out"]);
});

// ================= Requirement 5: oven rules =================
test("R5: 180 and 200 may overlap (gap 20)", () => {
  const r = planSchedule({ serveTime: "15:00", dishes: [oven("A", 60, 0, 180), oven("B", 60, 0, 200)] });
  assert.ok(r.ok);
  assert.ok(!r.steps.some((s) => s.text.startsWith("Cover")));
});
test("R5: 180 and 201 may not overlap (gap 21)", () => {
  const input = { serveTime: "15:00", dishes: [oven("A", 60, 0, 180), oven("B", 60, 0, 201)] };
  const r = planSchedule(input);
  assert.ok(r.ok);
  assert.ok(r.steps.some((s) => s.text === "Cover A with foil: rests 60 min longer" || s.text === "Cover B with foil: rests 60 min longer"));
  assert.deepEqual(independentCheck(input, r), []);
});
test("R5: at most 2 in oven at once (3 same-temp dishes)", () => {
  const input = { serveTime: "15:00", dishes: [oven("A", 60, 0, 180), oven("B", 60, 0, 180), oven("C", 60, 0, 180)] };
  const r = planSchedule(input);
  assert.ok(r.ok);
  assert.equal(r.steps.filter((s) => s.text.startsWith("Cover")).length, 1);
  assert.deepEqual(independentCheck(input, r), []);
});
test("R5: out at the same minute another goes in is not overlap", () => {
  // A ideal 13:00-14:00 rest 60; B ideal 14:00-15:00 at incompatible temp.
  const r = planSchedule({ serveTime: "15:00", dishes: [oven("A", 60, 60, 180), oven("B", 60, 0, 250)] });
  assert.ok(r.ok);
  assert.ok(!r.steps.some((s) => s.text.startsWith("Cover")));
});
test("R5: 1-minute overlap at incompatible temps IS a clash", () => {
  const input = { serveTime: "15:00", dishes: [oven("A", 61, 59, 180), oven("B", 60, 0, 250)] };
  const r = planSchedule(input);
  assert.ok(r.ok);
  assert.ok(r.steps.some((s) => s.text.startsWith("Cover")));
  assert.deepEqual(independentCheck(input, r), []);
});

// ================= Requirement 6: hob rules =================
test("R6: 4 hob dishes overlap freely; 5th is moved", () => {
  const four = { serveTime: "15:00", dishes: ["A", "B", "C", "D"].map((n) => hob(n, 30, 0)) };
  const r4 = planSchedule(four);
  assert.ok(r4.ok && !r4.steps.some((s) => s.text.startsWith("Cover")));
  const five = { serveTime: "15:00", dishes: ["A", "B", "C", "D", "E"].map((n) => hob(n, 30, 0)) };
  const r5 = planSchedule(five);
  assert.ok(r5.ok);
  assert.equal(r5.steps.filter((s) => s.text.startsWith("Cover")).length, 1);
  assert.deepEqual(independentCheck(five, r5), []);
});
test("R6: hob out-at-same-minute-as-in is not overlap", () => {
  const input = { serveTime: "15:00", dishes: [...["A", "B", "C", "D"].map((n) => hob(n, 30, 30)), hob("E", 30, 0)] };
  const r = planSchedule(input);
  assert.ok(r.ok && !r.steps.some((s) => s.text.startsWith("Cover")));
});
test("R6: hob and oven are independent (4 hob + 2 oven at once)", () => {
  const input = { serveTime: "15:00", dishes: [...["A", "B", "C", "D"].map((n) => hob(n, 30, 0)), oven("X", 30, 0, 180), oven("Y", 30, 0, 190)] };
  const r = planSchedule(input);
  assert.ok(r.ok && !r.steps.some((s) => s.text.startsWith("Cover")));
});

// ================= Requirement 7: fixing clashes =================
test("R7: default page example — foil note, everything ready at serve", () => {
  const input = { serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180), oven("Roast Potatoes", 60, 0, 220), hob("Sprouts", 15, 0)] };
  const r = planSchedule(input);
  assert.ok(r.ok);
  const foil = r.steps.filter((s) => s.text.startsWith("Cover"));
  assert.equal(foil.length, 1);
  assert.match(foil[0].text, /^Cover (Turkey|Roast Potatoes) with foil: rests \d+ min longer$/);
  assert.deepEqual(independentCheck(input, r), []);
});
test("R7: foil step appears at the take-out time of the moved dish", () => {
  const r = planSchedule({ serveTime: "15:00", dishes: [oven("A", 60, 0, 180), oven("B", 60, 0, 201)] });
  const foil = r.steps.find((s) => s.text.startsWith("Cover"));
  const name = /^Cover (\w+)/.exec(foil.text)[1];
  const out = r.steps.find((s) => s.text === `Take ${name} out`);
  assert.equal(foil.time, out.time);
  assert.equal(r.steps.indexOf(foil), r.steps.indexOf(out) + 1);
});

// ================= Requirement 8: nothing fits =================
test("R8: 25-hour cook can never fit; error names the dish; no schedule", () => {
  const r = planSchedule({ serveTime: "23:59", dishes: [oven("Ham", 1500, 0, 180)] });
  assert.equal(r.ok, false);
  assert.equal(r.steps, undefined);
  assert.match(r.errors.join(" "), /Ham/);
});
test("R8: dish that must start before 00:00 is rejected", () => {
  const r = planSchedule({ serveTime: "01:00", dishes: [hob("Soup", 50, 11)] });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /Soup/);
});
test("R8: dish starting exactly at 00:00 is allowed", () => {
  const r = planSchedule({ serveTime: "01:00", dishes: [hob("Soup", 50, 10)] });
  assert.ok(r.ok);
  assert.equal(r.steps[0].time, "00:00");
});
test("R8: clash that can't be resolved names the clashing dishes", () => {
  const r = planSchedule({ serveTime: "02:00", dishes: [oven("Turkey", 90, 0, 180), oven("Pie", 60, 0, 220)] });
  assert.equal(r.ok, false);
  const msg = r.errors.join(" ");
  assert.match(msg, /Turkey/);
  assert.match(msg, /Pie/);
});
test("R8: 'can't fit' only when truly infeasible (brute-force oracle, oven, 150 random cases)", () => {
  const rand = rng(12345);
  let fails = [];
  for (let c = 0; c < 150; c++) {
    const serve = 30 + Math.floor(rand() * 30);
    const n = 2 + Math.floor(rand() * 3);
    const dishes = [];
    for (let i = 0; i < n; i++) dishes.push({ name: "D" + i, cook: 5 + Math.floor(rand() * 20), rest: Math.floor(rand() * 8), place: "oven", temp: [160, 180, 200, 230][Math.floor(rand() * 4)] });
    const input = { serveTime: L.formatTime(serve), dishes: dishes.map((d) => oven(d.name, d.cook, d.rest, d.temp)) };
    const r = planSchedule(input);
    const truth = feasibleBrute(serve, dishes);
    if (r.ok !== truth) fails.push({ serve, dishes, app: r.ok, truth });
    if (r.ok) assert.deepEqual(independentCheck(input, r), [], JSON.stringify(dishes));
  }
  assert.deepEqual(fails, []);
});
test("R8: 'can't fit' only when truly infeasible (brute-force oracle, hob, 40 random cases)", () => {
  const rand = rng(777);
  let fails = [];
  for (let c = 0; c < 40; c++) {
    const serve = 15 + Math.floor(rand() * 10);
    const dishes = [];
    for (let i = 0; i < 5; i++) dishes.push({ name: "H" + i, cook: 4 + Math.floor(rand() * 10), rest: Math.floor(rand() * 4), place: "hob" });
    const input = { serveTime: L.formatTime(serve), dishes: dishes.map((d) => hob(d.name, d.cook, d.rest)) };
    const r = planSchedule(input);
    const truth = feasibleBrute(serve, dishes);
    if (r.ok !== truth) fails.push({ serve, dishes, app: r.ok, truth });
  }
  assert.deepEqual(fails, []);
});
test("R8: >7 oven dishes (heuristic path) — feasible plan is still found", () => {
  // 8 dishes, 60 min each, all 180 °C, serve 04:00: exactly 2 shelves x 4 hours = fits tightly.
  const input = { serveTime: "04:00", dishes: Array.from({ length: 8 }, (_, i) => oven("D" + i, 60, 0, 180)) };
  const r = planSchedule(input);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.deepEqual(independentCheck(input, r), []);
});
test("R8: >7 oven dishes with mixed temps — feasible plan is still found", () => {
  // Hot pair and cool pair must alternate; total 4 x 60 per shelf in 4 hours.
  const ds = [];
  for (let i = 0; i < 4; i++) ds.push(oven("Hot" + i, 60, 0, 230));
  for (let i = 0; i < 4; i++) ds.push(oven("Cool" + i, 60, 0, 160));
  const input = { serveTime: "04:00", dishes: ds };
  const r = planSchedule(input);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.deepEqual(independentCheck(input, r), []);
});

// ================= Requirement 9: checking input =================
const base = () => ({ serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180)] });
function expectError(input, re) {
  const r = planSchedule(input);
  assert.equal(r.ok, false, "should be rejected");
  assert.equal(r.steps, undefined, "no schedule");
  assert.match(r.errors.join(" | "), re);
}
test("R9: no serving time", () => { const i = base(); i.serveTime = ""; expectError(i, /serving time/i); });
test("R9: serving time only spaces", () => { const i = base(); i.serveTime = "   "; expectError(i, /serving time/i); });
test("R9: invalid serving time 24:00 / 15:60 / abc", () => {
  for (const t of ["24:00", "15:60", "abc", "1500"]) { const i = base(); i.serveTime = t; expectError(i, /serving time/i); }
});
test("R9: no dishes", () => expectError({ serveTime: "15:00", dishes: [] }, /dish/i));
test("R9: blank name and spaces-only name", () => {
  for (const n of ["", "   "]) { const i = base(); i.dishes[0].name = n; expectError(i, /Dish 1.*name/i); }
});
test("R9: cooking time blank/zero/negative/NaN/non-whole names dish and problem", () => {
  const cases = [["", /blank/], ["0", /zero/], ["-5", /negative/], ["abc", /not a number/], ["12.5", /whole/]];
  for (const [v, re] of cases) { const i = base(); i.dishes[0].cook = v; expectError(i, new RegExp("Turkey.*cooking time.*" + re.source)); }
});
test("R9: resting time negative/NaN/non-whole names dish and problem", () => {
  const cases = [["-1", /negative/], ["x", /not a number/], ["2.5", /whole/]];
  for (const [v, re] of cases) { const i = base(); i.dishes[0].rest = v; expectError(i, new RegExp("Turkey.*resting time.*" + re.source)); }
});
test("R9 (assumption): resting time 0 is allowed", () => {
  const i = base(); i.dishes[0].rest = "0"; assert.ok(planSchedule(i).ok);
});
test("R9: oven temperature missing/zero/negative names dish", () => {
  for (const v of ["", "0", "-180"]) { const i = base(); i.dishes[0].temp = v; expectError(i, /Turkey.*temperature/); }
});
test("R9: hob dish needs no temperature", () => {
  assert.ok(planSchedule({ serveTime: "15:00", dishes: [hob("Peas", 5, 0)] }).ok);
});
test("R9: error in second dish names that dish, not the first", () => {
  const i = { serveTime: "15:00", dishes: [oven("Turkey", 210, 50, 180), hob("Peas", "-3", 0)] };
  expectError(i, /Dish 2 \(Peas\): cooking time/);
});
test("R9 what-if: non-finite cooking time 'Infinity' is rejected as not a valid number", () => {
  const i = base(); i.dishes[0].cook = "Infinity";
  const r = planSchedule(i);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /cooking time/i, "should be an input error about cooking time, got: " + r.errors.join(" "));
});

// ================= Requirement 10: checking results =================
test("R10: random schedules pass the independent checker (300 cases)", () => {
  const rand = rng(2026);
  let bad = [];
  let made = 0;
  for (let c = 0; c < 300; c++) {
    const n = 1 + Math.floor(rand() * 7);
    const dishes = [];
    for (let i = 0; i < n; i++) {
      if (rand() < 0.5) dishes.push(oven("O" + i, 10 + Math.floor(rand() * 200), Math.floor(rand() * 60), 150 + 10 * Math.floor(rand() * 10)));
      else dishes.push(hob("H" + i, 5 + Math.floor(rand() * 60), Math.floor(rand() * 15)));
    }
    const input = { serveTime: L.formatTime(300 + Math.floor(rand() * 1100)), dishes };
    const r = planSchedule(input);
    if (!r.ok) continue;
    made++;
    const p = independentCheck(input, r);
    if (p.length) bad.push({ input, p: p.slice(0, 3) });
    // app's own checker should agree
    assert.deepEqual(L.checkSchedule(input, r), []);
  }
  assert.ok(made > 200, "made " + made);
  assert.deepEqual(bad, []);
});
