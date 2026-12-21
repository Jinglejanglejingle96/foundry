// Tests for app/logic.js against REQUIREMENTS.md (R1-R9).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");

const LOGIC = path.join(__dirname, "..", "app", "logic.js");
const { splitBill, formatPounds } = require(LOGIC);

const ok = (inp) => { const r = splitBill(inp); assert.equal(r.ok, true, "expected ok, got " + JSON.stringify(r)); return r; };
const bad = (inp) => {
  const r = splitBill(inp);
  assert.equal(r.ok, false, "expected error for " + JSON.stringify(inp));
  assert.equal(typeof r.error, "string"); assert.ok(r.error.length > 10, "error message should be clear");
  assert.equal(r.shares, undefined, "no split on error"); assert.equal(r.formatted, undefined);
  return r;
};
const sum = (a) => a.reduce((x, y) => x + y, 0);

// R1
test("R1: app is app/index.html + app/logic.js", () => {
  const files = fs.readdirSync(path.join(__dirname, "..", "app")).sort();
  assert.deepEqual(files, ["index.html", "logic.js"]);
});

// R3
test("R3: £100 + 10% tip -> £110.00 grand total", () => {
  const r = ok({ bill: "100", tip: "10", tipType: "percent", people: "1" });
  assert.equal(r.totalPence, 11000); assert.equal(formatPounds(r.totalPence), "£110.00");
  assert.deepEqual(r.formatted, ["£110.00"]);
});
test("R3: fixed £ tip is added as an amount", () => {
  const r = ok({ bill: "100", tip: "10", tipType: "fixed", people: "1" });
  assert.equal(r.totalPence, 11000);
  const r2 = ok({ bill: "20.50", tip: "2.25", tipType: "fixed", people: "2" });
  assert.equal(r2.totalPence, 2275); assert.deepEqual(r2.formatted, ["£11.38", "£11.37"]);
});
test("R3: unknown tip type is rejected", () => { bad({ bill: "10", tip: "1", tipType: "bogus", people: "1" }); });

// R4
test("R4: every amount has exactly two decimals and a £ sign", () => {
  for (const [p, s] of [[0, "£0.00"], [5, "£0.05"], [50, "£0.50"], [100, "£1.00"], [123456, "£1234.56"]])
    assert.equal(formatPounds(p), s);
  const r = ok({ bill: "7", tip: "0", tipType: "percent", people: "3" });
  for (const f of r.formatted) assert.match(f, /^£\d+\.\d{2}$/);
});
test("R4: no floating-point drift (0.1 + 0.2, 1.005, large values)", () => {
  assert.equal(ok({ bill: "0.10", tip: "0.20", tipType: "fixed", people: "1" }).totalPence, 30);
  assert.equal(ok({ bill: "1.005", tip: "0", tipType: "fixed", people: "1" }).billPence, 101); // half-up, not 100
  const big = ok({ bill: "9999999.99", tip: "0.01", tipType: "fixed", people: "1" });
  assert.equal(big.totalPence, 1000000000); assert.equal(big.formatted[0], "£10000000.00");
});
test("R4: shares are integer pence", () => {
  const r = ok({ bill: "10", tip: "0", tipType: "percent", people: "7" });
  for (const s of r.shares) assert.ok(Number.isInteger(s));
});

// R5
test("R5: £10.00 split 3 ways -> £3.34, £3.33, £3.33", () => {
  const r = ok({ bill: "10.00", tip: "0", tipType: "percent", people: "3" });
  assert.deepEqual(r.formatted, ["£3.34", "£3.33", "£3.33"]);
});
test("R5: leftover pennies go one each to the first people", () => {
  const r = ok({ bill: "0.05", tip: "0", tipType: "fixed", people: "3" });
  assert.deepEqual(r.shares, [2, 2, 1]);
  const r2 = ok({ bill: "0.02", tip: "0", tipType: "fixed", people: "5" });
  assert.deepEqual(r2.shares, [1, 1, 0, 0, 0]);
});
test("R5: shares always sum exactly to total (sweep)", () => {
  for (let pence = 0; pence <= 1003; pence += 17)
    for (const people of [1, 2, 3, 4, 6, 7, 9, 13]) for (const tip of ["0", "12.5", "15", "33.333"]) {
      const bill = (pence / 100).toFixed(2);
      const r = ok({ bill, tip, tipType: "percent", people: String(people) });
      assert.equal(sum(r.shares), r.totalPence);
      assert.equal(r.shares.length, people);
      assert.ok(Math.max(...r.shares) - Math.min(...r.shares) <= 1);
      for (let i = 1; i < r.shares.length; i++) assert.ok(r.shares[i] <= r.shares[i - 1]);
    }
});

// R6
test("R6: 12.5% of £10.01 -> £1.25 tip (rounded before splitting)", () => {
  const r = ok({ bill: "10.01", tip: "12.5", tipType: "percent", people: "1" });
  assert.equal(r.tipPence, 125); assert.equal(r.totalPence, 1126);
});
test("R6: exact half-penny rounds up; below half rounds down", () => {
  assert.equal(ok({ bill: "0.10", tip: "5", tipType: "percent", people: "1" }).tipPence, 1);     // 0.5p -> 1p
  assert.equal(ok({ bill: "0.30", tip: "5", tipType: "percent", people: "1" }).tipPence, 2);     // 1.5p -> 2p
  assert.equal(ok({ bill: "0.10", tip: "4.9", tipType: "percent", people: "1" }).tipPence, 0);   // 0.49p -> 0
  assert.equal(ok({ bill: "0.10", tip: "5.1", tipType: "percent", people: "1" }).tipPence, 1);   // 0.51p -> 1
});
test("R6: tip rounded before splitting (shares sum to rounded total)", () => {
  const r = ok({ bill: "10.01", tip: "12.5", tipType: "percent", people: "3" });
  assert.deepEqual(r.shares, [376, 375, 375]);
});

// R7
test("R7: one person pays the full total", () => {
  const r = ok({ bill: "42.17", tip: "10", tipType: "percent", people: "1" });
  assert.deepEqual(r.shares, [r.totalPence]);
});
test("R7: zero, negative, decimal, blank, text people -> error, no split", () => {
  for (const p of ["0", "-1", "-3", "2.5", "1.0", "", "   ", "abc", "1e2", null, undefined, "Infinity", "NaN"]) {
    const r = bad({ bill: "10", tip: "0", tipType: "percent", people: p });
    assert.match(r.error, /people/i);
  }
});
test("R7: whole numbers with surrounding spaces accepted", () => {
  assert.equal(ok({ bill: "10", tip: "0", tipType: "percent", people: " 2 " }).shares.length, 2);
});

// R8
test("R8: bill of £0.00 allowed and gives £0.00 each", () => {
  const r = ok({ bill: "0.00", tip: "10", tipType: "percent", people: "3" });
  assert.deepEqual(r.formatted, ["£0.00", "£0.00", "£0.00"]);
});
test("R8: zero tip allowed", () => { assert.equal(ok({ bill: "5", tip: "0", tipType: "fixed", people: "1" }).tipPence, 0); });
test("R8: empty / text / negative bill -> error, no split", () => {
  for (const b of ["", "  ", "abc", "-1", "-0.01", "£10", "1,000", "1e3", null, undefined, "NaN", "Infinity", "."]) {
    const r = bad({ bill: b, tip: "0", tipType: "percent", people: "1" });
    assert.match(r.error, /bill/i);
  }
});
test("R8: empty / text / negative tip -> error, no split (both tip types)", () => {
  for (const t of ["", "abc", "-5", "-0.01", null, undefined, "10%"]) for (const tt of ["percent", "fixed"]) {
    const r = bad({ bill: "10", tip: t, tipType: tt, people: "1" });
    assert.match(r.error, /tip/i);
  }
});

// R9
test("R9: logic.js usable with no page open (no DOM globals needed)", () => {
  const src = fs.readFileSync(LOGIC, "utf8");
  const ctx = { module: { exports: {} } }; vm.createContext(ctx); vm.runInContext(src, ctx);
  assert.equal(typeof ctx.module.exports.splitBill, "function");
  const r = ctx.module.exports.splitBill({ bill: "10", tip: "0", tipType: "percent", people: "3" });
  assert.equal(r.ok, true); assert.equal(r.shares.length, 3);
});
test("R9: returns shares list or an error object", () => {
  assert.ok(Array.isArray(ok({ bill: "1", tip: "0", tipType: "percent", people: "1" }).shares));
  assert.equal(typeof bad({}).error, "string");
  assert.equal(splitBill(undefined).ok, false);
});
