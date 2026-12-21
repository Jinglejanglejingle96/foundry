// Unit tests for app/logic.js — requirements R1, R3, R4, R5, R7, R8.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const L = require(path.join(__dirname, "..", "app", "logic.js"));

test("R1: logic.js loads in Node with no DOM and exports the calculations", () => {
  for (const f of ["validateSize", "parseSizes", "paperForBox", "totalPaper", "rollsNeeded", "formatArea"]) {
    assert.equal(typeof L[f], "function", f);
  }
  const src = fs.readFileSync(path.join(__dirname, "..", "app", "logic.js"), "utf8");
  assert.doesNotMatch(src, /\b(document|window)\./, "logic.js must not touch the DOM");
});

test("R1: index.html exists and loads logic.js", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "app", "index.html"), "utf8");
  assert.match(html, /<script\s+src="logic\.js"><\/script>/);
});

test("R3: 10x10x10 box needs 45 x 25 = 1125 cm2", () => {
  assert.equal(L.paperForBox(10, 10, 10), 1125);
});

test("R3: formula (2(w+h)+5)(l+h+5) on a non-cube box, argument order matters", () => {
  // l=30, w=20, h=15 -> (2*35+5)*(30+15+5) = 75*50 = 3750
  assert.equal(L.paperForBox(30, 20, 15), 3750);
  // swapping l and w must change the result: l=20, w=30, h=15 -> 95*40 = 3800
  assert.equal(L.paperForBox(20, 30, 15), 3800);
});

test("R2/R3: decimals work in the formula (12.5 x 10 x 10)", () => {
  assert.equal(L.paperForBox(12.5, 10, 10), 45 * 27.5);
});

test("R4: shown per-box paper is rounded to the nearest whole cm2", () => {
  assert.equal(L.formatArea(1125.4), "1,125");
  assert.equal(L.formatArea(1125.5), "1,126");
  assert.equal(L.formatArea(1125.6), "1,126");
  assert.equal(L.formatArea(999.5), "1,000");
  assert.equal(L.formatArea(1234567.2), "1,234,567");
});

test("R5: total is sum of unrounded amounts, rounded once", () => {
  const b = { length: 0.2, width: 0.1, height: 0.1 }; // 5.4 * 5.3 = 28.62 each
  assert.equal(L.formatArea(L.totalPaper([b, b])), "57"); // not 29 + 29 = 58
});

test("R5: total of no boxes is 0", () => {
  assert.equal(L.totalPaper([]), 0);
  assert.equal(L.formatArea(L.totalPaper([])), "0");
});

test("R6/R7: default roll 70 x 200 = 14000 cm2; 14000 -> 1, 14001 -> 2, 0 -> 0", () => {
  assert.equal(L.rollsNeeded(14000, 70, 200), 1);
  assert.equal(L.rollsNeeded(14001, 70, 200), 2);
  assert.equal(L.rollsNeeded(0, 70, 200), 0);
});

test("R7: always rounds up (just over 1 roll, many rolls, custom roll)", () => {
  assert.equal(L.rollsNeeded(1, 70, 200), 1);
  assert.equal(L.rollsNeeded(14000.5, 70, 200), 2);
  assert.equal(L.rollsNeeded(28000, 70, 200), 2);
  assert.equal(L.rollsNeeded(28000.1, 70, 200), 3);
  assert.equal(L.rollsNeeded(1125, 50, 10), 3); // 1125/500 = 2.25
});

test("R8: zero, negative, empty and non-number sizes give a named message", () => {
  assert.equal(L.validateSize("Height", "0"), "Height must be greater than 0 cm.");
  assert.equal(L.validateSize("Height", "0.0"), "Height must be greater than 0 cm.");
  assert.equal(L.validateSize("Width", "-3"), "Width must be greater than 0 cm.");
  assert.equal(L.validateSize("Length", ""), "Length must not be empty.");
  assert.equal(L.validateSize("Length", "   "), "Length must not be empty.");
  assert.equal(L.validateSize("Length", undefined), "Length must not be empty.");
  assert.equal(L.validateSize("Roll width", "abc"), "Roll width must be a number.");
  assert.equal(L.validateSize("Roll length", "NaN"), "Roll length must be a number.");
  assert.equal(L.validateSize("Roll length", "Infinity"), "Roll length must be a number.");
  assert.equal(L.validateSize("Width", "12cm"), "Width must be a number.");
});

test("R8: good sizes (incl. decimals and surrounding spaces) pass", () => {
  assert.equal(L.validateSize("Length", "12.5"), null);
  assert.equal(L.validateSize("Length", " 7 "), null);
  assert.deepEqual(L.parseSizes([["Length", "12.5"], ["Width", "3"]]), { ok: true, values: { Length: 12.5, Width: 3 } });
});

test("R8: parseSizes rejects the whole set if any field is bad", () => {
  const r = L.parseSizes([["Length", "10"], ["Width", "x"], ["Height", "5"]]);
  assert.deepEqual(r, { ok: false, error: "Width must be a number." });
});
