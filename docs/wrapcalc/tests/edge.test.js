// "What if?" probes beyond the worked examples. Failures here are findings, not necessarily spec breaches.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const L = require(path.join(__dirname, "..", "app", "logic.js"));

test("R7 edge: float noise exactly at a roll boundary does not add a roll", () => {
  // (0.1 + 0.2) * 140000 / 3 is 14000.000000000002 in floating point; meant to be exactly 1 roll
  const t = (0.1 + 0.2) * 140000 / 3;
  assert.ok(t > 14000, "precondition: float noise present");
  assert.equal(L.rollsNeeded(t, 70, 200), 1);
});

test("R7 edge: a total a hair over one roll must still round UP to 2 (spec: 'always rounded up')", () => {
  // 14000.00001 cm2 is > 1 roll; the 1e-9 tolerance swallows it.
  assert.equal(L.rollsNeeded(14000.00001, 70, 200), 2);
});

test("R7 edge: with tiny rolls the tolerance is relative to roll count, not cm2", () => {
  // 1 cm2 roll, total 1e9 + 0.5 cm2 -> must be 1e9 + 1 rolls
  assert.equal(L.rollsNeeded(1e9 + 0.5, 1, 1), 1e9 + 1);
});

test("R8 edge: hex-style input '0x10' - is it 'not a number'?", () => {
  // Number('0x10') === 16, so it is accepted as 16 cm. Recorded for the team; spec is silent.
  assert.equal(L.validateSize("Length", "0x10"), null);
});

test("R8 edge: comma decimal '12,5' is rejected with a named message", () => {
  assert.equal(L.validateSize("Length", "12,5"), "Length must be a number.");
});

test("R8 edge: underflow '1e-400' (parses to 0) is rejected", () => {
  assert.equal(L.validateSize("Height", "1e-400"), "Height must be greater than 0 cm.");
});

test("R4/R5 edge: absurdly large but finite sizes still give a numeric total", () => {
  const v = L.parseSizes([["Length", "1e200"], ["Width", "1e200"], ["Height", "1e200"]]);
  assert.equal(v.ok, true);
  const t = L.paperForBox(1e200, 1e200, 1e200);
  assert.ok(Number.isFinite(t), "paper overflowed to " + t + ", would display as '" + L.formatArea(t) + " cm2'");
});

test("R4 edge: formatArea on 1e21+ keeps thousands separators", () => {
  assert.equal(L.formatArea(1e21), "1,000,000,000,000,000,000,000");
});
