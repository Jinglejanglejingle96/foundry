// Tests for app/ against REQUIREMENTS.md. Run: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const APP = path.join(__dirname, "..", "app");
const logic = require(path.join(APP, "logic.js"));
const { splitBill, splitPennies, formatPennies } = logic;

const sum = (a) => a.reduce((x, y) => x + y, 0);
const shareToPennies = (s) => {
  const m = /^£([\d,]+)\.(\d{2})$/.exec(s);
  assert.ok(m, `bad share format: ${s}`);
  return parseInt(m[1].replace(/,/g, ""), 10) * 100 + parseInt(m[2], 10);
};

// ---- Minimal fake DOM so we can run the page's real inline script ----
function loadPage() {
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  function el(id) {
    return {
      id, value: "", textContent: "", children: [], listeners: {},
      set innerHTML(v) { if (v === "") this.children = []; },
      get innerHTML() { return ""; },
      appendChild(c) { this.children.push(c); },
      addEventListener(type, fn) { this.listeners[type] = fn; },
    };
  }
  const els = {};
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) els[m[1]] = el(m[1]);
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: (tag) => ({ tag, textContent: "" }),
  };
  const ctx = vm.createContext({ document, Number, String, Math, parseInt });
  for (const [, attrs, body] of scripts) {
    const src = /src="([^"]+)"/.exec(attrs);
    const code = src ? fs.readFileSync(path.join(APP, src[1]), "utf8") : body;
    vm.runInContext(code, ctx);
  }
  return {
    els,
    submit(total, people) {
      els.total.value = total; els.people.value = people;
      els.form.listeners.submit({ preventDefault() {} });
      return { error: els.error.textContent, items: els.shares.children.map((c) => c.textContent) };
    },
  };
}

// ---- R1: two files ----
test("R1: app consists of index.html and logic.js, and the page loads logic.js", () => {
  const files = fs.readdirSync(APP).sort();
  assert.deepEqual(files, ["index.html", "logic.js"]);
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  assert.match(html, /<script\s+src="logic\.js"><\/script>/);
});

// ---- R2: page fields + button ----
test("R2: page has total field, people field and a button that shows shares", () => {
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  assert.match(html, /<input[^>]*id="total"/);
  assert.match(html, /<input[^>]*id="people"/);
  assert.match(html, /<label for="total">[^<]*£/);
  assert.match(html, /<button[^>]*type="submit"/);
  const page = loadPage();
  const r = page.submit("10.00", "3");
  assert.equal(r.error, "");
  assert.deepEqual(r.items, ["Person 1: £3.34", "Person 2: £3.33", "Person 3: £3.33"]);
});

// ---- R3: exact sum ----
test("R3: £10.00 / 3 gives £3.34, £3.33, £3.33", () => {
  assert.deepEqual(splitBill("10.00", "3").shares, ["£3.34", "£3.33", "£3.33"]);
});

test("R3: shares always sum to the total (exhaustive small range + samples)", () => {
  for (let total = 0; total <= 2000; total++) {
    for (let people = 1; people <= 13; people++) {
      const s = splitPennies(total, people);
      assert.equal(sum(s), total, `${total}p / ${people}`);
    }
  }
  // through the full string path too
  for (const [t, p] of [["0.10", "3"], ["0.3", "7"], ["123.45", "6"], ["1,000.01", "9"], ["£50", "4"]]) {
    const r = splitBill(t, p);
    const expected = Math.round(parseFloat(t.replace(/[£,]/g, "")) * 100);
    assert.equal(sum(r.shares.map(shareToPennies)), expected, `${t} / ${p}`);
  }
});

// ---- R4: fair rounding ----
test("R4: no two shares differ by more than 1p, extras go to different people", () => {
  for (let total = 0; total <= 2000; total += 7) {
    for (let people = 1; people <= 25; people++) {
      const s = splitPennies(total, people);
      assert.equal(s.length, people);
      assert.ok(Math.max(...s) - Math.min(...s) <= 1, `${total}/${people}: ${s}`);
      const base = Math.floor(total / people);
      // each person gets at most one extra penny => leftover spread over distinct people
      assert.equal(s.filter((x) => x === base + 1).length, total % people);
    }
  }
});

// ---- R5: whole pennies, 2dp formatting ----
test("R5: every share is an integer number of pennies", () => {
  for (const [t, p] of [["0.30", "3"], ["10", "3"], ["0.1", "2"], ["99999.99", "7"]]) {
    for (const x of splitBill(t, p).pennies) assert.ok(Number.isInteger(x));
  }
});

test("R5: shares shown with exactly 2 decimal places, no float glitches", () => {
  assert.deepEqual(splitBill("6.60", "2").shares, ["£3.30", "£3.30"]);
  assert.deepEqual(splitBill("0.3", "1").shares, ["£0.30"]);
  assert.deepEqual(splitBill("0.30", "3").shares, ["£0.10", "£0.10", "£0.10"]);
  assert.equal(formatPennies(330), "£3.30");
  assert.equal(formatPennies(5), "£0.05");
  assert.equal(formatPennies(0), "£0.00");
  for (let total = 0; total <= 1500; total += 13) {
    for (let people = 1; people <= 11; people++) {
      const r = splitBill((total / 100).toFixed(2), String(people));
      for (const s of r.shares) assert.match(s, /^£[\d,]+\.\d{2}$/, s);
    }
  }
});

// ---- R6: bad totals ----
for (const bad of ["", "   ", "abc", "-5", "-0.01", "10.005", "1.234", "12a", "1.2.3", "NaN", "Infinity", "1e3", "."]) {
  test(`R6: total ${JSON.stringify(bad)} gives an error and no shares`, () => {
    const r = splitBill(bad, "3");
    assert.equal(typeof r.error, "string");
    assert.ok(r.error.length > 5);
    assert.equal(r.shares, undefined);
    const page = loadPage().submit(bad, "3");
    assert.ok(page.error.length > 5, "page shows message");
    assert.deepEqual(page.items, [], "page shows no shares");
  });
}

// ---- R7: bad people ----
for (const bad of ["", "  ", "0", "-1", "-3", "2.5", "abc", "3a", "1e2", "0.0", "Infinity"]) {
  test(`R7: people ${JSON.stringify(bad)} gives an error and no shares`, () => {
    const r = splitBill("10.00", bad);
    assert.equal(typeof r.error, "string");
    assert.ok(r.error.length > 5);
    assert.equal(r.shares, undefined);
    const page = loadPage().submit("10.00", bad);
    assert.ok(page.error.length > 5);
    assert.deepEqual(page.items, []);
  });
}

test("R6/R7: an earlier error is cleared and old shares removed on resubmit", () => {
  const page = loadPage();
  assert.equal(page.submit("10", "3").items.length, 3);
  const bad = page.submit("10", "0");
  assert.deepEqual(bad.items, []);
  assert.ok(bad.error);
  const good = page.submit("10", "2");
  assert.equal(good.error, "");
  assert.equal(good.items.length, 2);
});

// ---- R8: zero bill, one person ----
test("R8: £0.00 bill gives £0.00 each", () => {
  assert.deepEqual(splitBill("0.00", "4").shares, ["£0.00", "£0.00", "£0.00", "£0.00"]);
  assert.deepEqual(splitBill("0", "1").shares, ["£0.00"]);
});

test("R8: one person gets the full total", () => {
  assert.deepEqual(splitBill("10.00", "1").shares, ["£10.00"]);
  assert.deepEqual(splitBill("123.45", "1").shares, ["£123.45"]);
  assert.deepEqual(splitBill("99999.99", "1").pennies, [9999999]);
});

// ---- R9: odd cases ----
test("R9: 1p split 3 ways gives £0.01, £0.00, £0.00", () => {
  assert.deepEqual(splitBill("0.01", "3").shares, ["£0.01", "£0.00", "£0.00"]);
});

test("R9: more people than pennies still adds up", () => {
  const r = splitBill("0.05", "12");
  assert.equal(sum(r.pennies), 5);
  assert.equal(r.pennies.filter((x) => x === 1).length, 5);
});

test("R9: £99,999.99 adds up exactly for many group sizes", () => {
  for (const t of ["99999.99", "99,999.99", "£99999.99"]) {
    for (let people = 1; people <= 50; people++) {
      const r = splitBill(t, String(people));
      assert.ok(!r.error, `${t}/${people}: ${r.error}`);
      assert.equal(sum(r.pennies), 9999999);
      assert.equal(sum(r.shares.map(shareToPennies)), 9999999);
    }
  }
  assert.deepEqual(splitBill("99999.99", "3").shares, ["£33,333.33", "£33,333.33", "£33,333.33"]);
});

// ---- R10: open question; only verify nothing from the vendor/pip route was pulled in ----
test("R10: app does not depend on vendor/bill-helper or Python split_pennies", () => {
  const src = fs.readFileSync(path.join(APP, "logic.js"), "utf8") + fs.readFileSync(path.join(APP, "index.html"), "utf8");
  assert.doesNotMatch(src, /vendor|bill-helper|split_pennies|pip/);
});

// ---- R6 (fix): commas only allowed as thousands separators ----
for (const bad of ["1,0", "10,00", "1,00.00", ",100", "100,", "1,,000", "1,0000", "12,34,567", "1,000,00", ",", "1.000,50"]) {
  test(`R6: malformed comma total ${JSON.stringify(bad)} gives an error and no shares`, () => {
    const r = splitBill(bad, "2");
    assert.equal(typeof r.error, "string");
    assert.ok(r.error.length > 5);
    assert.equal(r.shares, undefined);
    const page = loadPage().submit(bad, "2");
    assert.ok(page.error.length > 5);
    assert.deepEqual(page.items, []);
  });
}

test("R6: valid thousands separators are still accepted with the right value", () => {
  const cases = [["1,000", 100000], ["1,234.50", 123450], ["£12,345.67", 1234567], ["99,999.99", 9999999], ["1,000,000", 100000000], ["1,000.", 100000]];
  for (const [t, p] of cases) {
    const r = splitBill(t, "1");
    assert.ok(!r.error, `${t}: ${r.error}`);
    assert.deepEqual(r.pennies, [p], t);
  }
});

test("R6: comma total with more than 2 decimals is still rejected", () => {
  const r = splitBill("1,000.005", "2");
  assert.ok(r.error);
  assert.equal(r.shares, undefined);
});
