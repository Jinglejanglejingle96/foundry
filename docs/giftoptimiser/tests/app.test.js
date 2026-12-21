"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { logic, html, APP, runPage, text } = require("./helpers.js");
const { parseBudget, parseGifts, pickGifts, optimise, formatPounds, parsePence } = logic;

// ---------- R1 Files / offline ----------
test("R1: app/ contains exactly index.html and logic.js", () => {
  assert.deepEqual(fs.readdirSync(APP).sort(), ["index.html", "logic.js"]);
});
test("R1: no external URLs, images, fonts or linked stylesheets", () => {
  const both = html + fs.readFileSync(APP + "/logic.js", "utf8");
  assert.doesNotMatch(both, /https?:\/\//i);
  assert.doesNotMatch(both, /\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, "protocol-relative URL");
  assert.doesNotMatch(html, /<img|<link|<iframe|<video|<audio|<object|<embed|@import|url\(|@font-face/i);
  const srcs = [...html.matchAll(/\bsrc\s*=\s*"([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(srcs, ["logic.js"]);
});

// ---------- R2 Budget ----------
test("R2: valid budgets in pence", () => {
  assert.deepEqual(parseBudget("50"), { pence: 5000 });
  assert.deepEqual(parseBudget("49.99"), { pence: 4999 });
  assert.deepEqual(parseBudget("49.9"), { pence: 4990 });
  assert.deepEqual(parseBudget("  12.50 "), { pence: 1250 });
  assert.deepEqual(parseBudget("0.01"), { pence: 1 });
});
for (const bad of ["", "   ", null, undefined, "abc", "0", "0.00", "-5", "-0.01", "49.999", "1e3", "12,50", "£50", "5.", ".", "NaN", "Infinity"]) {
  test("R2: budget " + JSON.stringify(bad) + " gives an error and no gifts", () => {
    const b = parseBudget(bad);
    assert.ok(b.error && b.error.length > 5, "error expected");
    const r = optimise(bad, "Mum: Socks, 1, 5");
    assert.ok(r.error);
    assert.equal(r.chosen, undefined);
  });
}

// ---------- R3 Gift format ----------
test("R3: basic line parsed and trimmed", () => {
  const r = parseGifts("   Dad  :   Book  ,  12.50 ,  8   ");
  assert.deepEqual(r.gifts, [{ line: 1, person: "Dad", name: "Book", pence: 1250, joy: 8 }]);
});
test("R3: gift name containing a comma", () => {
  const r = parseGifts("Mum: Socks, red, 5, 7");
  assert.equal(r.gifts[0].name, "Socks, red");
  assert.equal(r.gifts[0].pence, 500);
  assert.equal(r.gifts[0].joy, 7);
});
test("R3: gift name with several commas and a colon", () => {
  const r = parseGifts("Gran: Tea: green, loose, large, 3.25, 6");
  assert.equal(r.gifts[0].person, "Gran");
  assert.equal(r.gifts[0].name, "Tea: green, loose, large");
  assert.equal(r.gifts[0].pence, 325);
});
test("R3: CRLF line endings", () => {
  const r = parseGifts("Mum: A, 1, 2\r\nDad: B, 3, 4\r\n");
  assert.equal(r.gifts.length, 2);
  assert.equal(r.gifts[1].joy, 4);
});

// ---------- R4 Blank lines ----------
test("R4: blank and whitespace-only lines ignored; line numbers still count them", () => {
  const r = parseGifts("\n   \n\t\nMum: A, 1, 2\n\n  \nDad: B, 3, 4\n   ");
  assert.equal(r.error, undefined);
  assert.deepEqual(r.gifts.map((g) => g.line), [4, 7]);
});
test("R4: only blank lines -> no error, no gifts", () => {
  assert.deepEqual(parseGifts("\n  \n\t\n"), { gifts: [] });
  const r = optimise("10", "\n   \n");
  assert.equal(r.error, undefined);
  assert.equal(r.empty, true);
});

// ---------- R5 Malformed ----------
const malformed = [
  ["missing colon", "Mum Socks, 5, 7"],
  ["empty person", "  : Socks, 5, 7"],
  ["empty gift name", "Mum:  , 5, 7"],
  ["empty gift name (comma name)", "Mum: , , 5, 7"],
  ["only two parts", "Mum: Socks, 5"],
  ["only one part", "Mum: Socks"],
  ["nothing after colon", "Mum:"],
];
for (const [label, bad] of malformed) {
  test("R5: " + label + " -> error with line number and text; nothing picked", () => {
    const input = "Dad: Book, 12, 8\n\n" + bad + "\nGran: Tea, 3, 4";
    const r = parseGifts(input);
    assert.ok(r.error, "error expected");
    assert.match(r.error, /\bLine 3\b/);
    assert.ok(r.error.includes(bad.trim()), "error should quote the line: " + r.error);
    const o = optimise("100", input);
    assert.ok(o.error);
    assert.equal(o.chosen, undefined);
  });
}

test("R5: gift names made only of commas/spaces are rejected", () => {
  for (const bad of ["Mum: ,, 5, 7", "Mum: , , , 5, 7", "Mum:  ,  , 5, 7"]) {
    const r = parseGifts(bad);
    assert.ok(r.error, "error expected for " + JSON.stringify(bad));
    assert.match(r.error, /Line 1/);
  }
});
test("R5/R3: real names with commas still accepted after the fix", () => {
  assert.equal(parseGifts("Mum: Socks, red, 5, 7").gifts[0].name, "Socks, red");
  assert.equal(parseGifts("Gran: Tea: green, loose, 3.25, 6").gifts[0].name, "Tea: green, loose");
});

// ---------- R6 Price / joy ----------
for (const p of ["0", "0.00", "-5", "abc", "1.234", "", "1e2", "£5", "5..0", "+5"]) {
  test("R6: price " + JSON.stringify(p) + " rejected with line number", () => {
    const r = parseGifts("Dad: Book, 3, 4\nMum: Socks, " + p + ", 7");
    assert.ok(r.error, "error expected");
    assert.match(r.error, /\bLine 2\b/);
    assert.match(r.error, /price/i);
  });
}
for (const j of ["0", "11", "7.5", "abc", "", "-1", "1e1", "7.0"]) {
  test("R6: joy " + JSON.stringify(j) + " rejected with line number", () => {
    const r = parseGifts("Dad: Book, 3, 4\nMum: Socks, 5, " + j);
    assert.ok(r.error, "error expected");
    assert.match(r.error, /\bLine 2\b/);
    assert.match(r.error, /joy/i);
  });
}
test("R6: boundary values accepted (price 0.01, joy 1 and 10)", () => {
  const r = parseGifts("A: x, 0.01, 1\nB: y, 0.1, 10\nC: z, 99.9, 5");
  assert.equal(r.error, undefined);
  assert.deepEqual(r.gifts.map((g) => [g.pence, g.joy]), [[1, 1], [10, 10], [9990, 5]]);
});

// ---------- R7 Picking ----------
const G = (person, name, pounds, joy) => ({ person, name, pence: Math.round(pounds * 100), joy });
test("R7: greedy-by-joy trap: optimum needs the lower-joy gift", () => {
  const gifts = [G("Mum", "Big", 10, 10), G("Mum", "Small", 4, 6), G("Dad", "Book", 6, 9)];
  const r = pickGifts(gifts, 1000);
  assert.equal(r.totalJoy, 15);
  assert.deepEqual(r.chosen.map((g) => g.name).sort(), ["Book", "Small"]);
});
test("R7: greedy-by-ratio trap", () => {
  const gifts = [G("A", "a", 1, 2), G("B", "b", 5, 6), G("C", "c", 5, 6)];
  assert.equal(pickGifts(gifts, 1000).totalJoy, 12);
});
test("R7: at most one gift per person, case-insensitive", () => {
  const gifts = [G("Mum", "a", 1, 5), G("mum", "b", 1, 5), G("MUM", "c", 1, 5), G("Dad", "d", 1, 1)];
  const r = pickGifts(gifts, 100000);
  assert.equal(r.totalJoy, 6);
  assert.equal(r.chosen.filter((g) => g.person.toLowerCase() === "mum").length, 1);
});
test("R7: optimise() end-to-end via text, case-insensitive people", () => {
  const r = optimise("20", "mum: Socks, 5, 7\nMum: Scarf, 15, 9\nDad: Book, 12.50, 8\nDad: Mug, 6, 5");
  assert.equal(r.totalJoy, 15); // Socks + Book = 17.50
  assert.equal(r.spentPence, 1750);
});

function brute(gifts, budget) {
  const groups = new Map();
  for (const g of gifts) { const k = g.person.toLowerCase(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(g); }
  const gs = [...groups.values()];
  let best = 0;
  (function rec(i, cost, joy) {
    if (cost > budget) return;
    if (i === gs.length) { if (joy > best) best = joy; return; }
    rec(i + 1, cost, joy);
    for (const g of gs[i]) rec(i + 1, cost + g.pence, joy + g.joy);
  })(0, 0, 0);
  return best;
}
test("R7: matches brute force on 500 random seeded cases", () => {
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const names = ["Mum", "mum", "Dad", "DAD", "Gran", "Tom", "Amy", "Bo"];
  for (let c = 0; c < 500; c++) {
    const gifts = [];
    const n = 1 + rnd(10);
    for (let i = 0; i < n; i++) gifts.push({ person: names[rnd(names.length)], name: "g" + i, pence: 1 + rnd(3000), joy: 1 + rnd(10) });
    const budget = 1 + rnd(6000);
    const r = pickGifts(gifts, budget);
    const exp = brute(gifts, budget);
    assert.equal(r.totalJoy, exp, "case " + c + " " + JSON.stringify({ gifts, budget }));
    const spent = r.chosen.reduce((s, g) => s + g.pence, 0);
    assert.ok(spent <= budget);
    assert.equal(r.chosen.reduce((s, g) => s + g.joy, 0), r.totalJoy);
    assert.equal(r.spentPence, spent);
    assert.equal(r.leftPence, budget - spent);
    const people = r.chosen.map((g) => g.person.toLowerCase());
    assert.equal(new Set(people).size, people.length);
  }
});
test("R7: scales to 200 people x 5 gifts quickly", () => {
  const gifts = [];
  for (let p = 0; p < 200; p++) for (let i = 0; i < 5; i++) gifts.push({ person: "P" + p, name: "g", pence: 100 + ((p * 7 + i * 13) % 900), joy: 1 + ((p + i) % 10) });
  const t0 = Date.now();
  const r = pickGifts(gifts, 50000);
  assert.ok(Date.now() - t0 < 2000);
  assert.ok(r.spentPence <= 50000);
});

// ---------- R8 Money maths ----------
test("R8: 0.10 + 0.20 fits a 0.30 budget exactly", () => {
  const r = optimise("0.30", "A: x, 0.10, 1\nB: y, 0.20, 1");
  assert.equal(r.totalJoy, 2);
  assert.equal(r.spentPence, 30);
  assert.equal(r.leftPence, 0);
});
test("R8: gift priced exactly at remaining budget allowed", () => {
  const r = optimise("12.50", "A: x, 7.25, 3\nB: y, 5.25, 4");
  assert.equal(r.chosen.length, 2);
  assert.equal(r.leftPence, 0);
});
test("R8: one penny over is not allowed", () => {
  const r = optimise("12.49", "A: x, 7.25, 3\nB: y, 5.25, 4");
  assert.equal(r.chosen.length, 1);
  assert.equal(r.totalJoy, 4);
});
test("R8: tricky float values parse exactly", () => {
  for (const [s, p] of [["0.29", 29], ["1.15", 115], ["4.35", 435], ["0.07", 7], ["19.99", 1999], ["1.1", 110]]) assert.equal(parsePence(s), p);
});
test("R8: many small floats sum exactly", () => {
  const lines = Array.from({ length: 10 }, (_, i) => "P" + i + ": g, 0.10, 1").join("\n");
  const r = optimise("1.00", lines);
  assert.equal(r.totalJoy, 10);
  assert.equal(r.leftPence, 0);
});

// ---------- R9 Results shown ----------
test("R9: formatPounds", () => {
  assert.equal(formatPounds(1250), "£12.50");
  assert.equal(formatPounds(5), "£0.05");
  assert.equal(formatPounds(0), "£0.00");
  assert.equal(formatPounds(100000), "£1000.00");
});
test("R9: page shows chosen gifts, total joy, spent and left", () => {
  const out = runPage("20", "Mum: Socks, red, 5, 7\nDad: Book, 12.50, 8\nDad: Mug, 6, 5");
  const t = text(out);
  assert.match(t, /Mum Socks, red £5\.00/);
  assert.match(t, /Dad Book £12\.50/);
  assert.doesNotMatch(t, /Mug/);
  assert.match(t, /Total joy: 15/);
  assert.match(t, /Money spent: £17\.50/);
  assert.match(t, /Money left: £2\.50/);
});
test("R9: nothing fits -> clear message, no table", () => {
  const out = runPage("1", "Mum: Socks, 5, 7");
  assert.doesNotMatch(out, /<table/);
  assert.match(text(out), /No gift fits within your budget of £1\.00/);
});
test("R9: no gift ideas -> clear message, no table", () => {
  const out = runPage("10", "  \n ");
  assert.doesNotMatch(out, /<table/);
  assert.match(text(out), /No gift ideas/i);
});
test("R9: errors are displayed on the page and HTML is escaped", () => {
  const out = runPage("10", "<b>Mum</b> Socks, 5, 7");
  assert.match(out, /class="error"/);
  assert.match(out, /Line 1/);
  assert.doesNotMatch(out, /<b>Mum/);
  const ok = runPage("10", "<i>Mum</i>: <script>x</script>, 5, 7");
  assert.doesNotMatch(ok, /<script>|<i>/);
});

// ---------- R10 Festive look ----------
function lum(hex) {
  const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "";
const v = (name) => (style.match(new RegExp("--" + name + "\\s*:\\s*(#[0-9a-f]{6})", "i")) || [])[1];
test("R10: inline <style> defines red, green, gold and a white/cream", () => {
  assert.ok(style.length > 0);
  for (const n of ["red", "green", "gold"]) assert.ok(v(n), "missing --" + n);
  assert.match(style, /#fff\b|#ffffff|--cream/i);
});
test("R10: text contrast >= 4.5:1 (WCAG AA)", () => {
  const pairs = [
    ["body ink on cream", v("ink"), v("cream")],
    ["button white on red", "#ffffff", v("red")],
    ["button hover white", "#ffffff", "#8e0e18"],
    ["error text", "#7a0010", "#ffe3e3"],
    ["heading red on cream", v("red"), v("cream")],
    ["labels green on cream", v("green"), v("cream")],
    ["table header white on green", "#ffffff", v("green")],
    ["hint #444 on cream", "#444444", v("cream")],
  ];
  for (const [label, a, b] of pairs) assert.ok(contrast(a, b) >= 4.5, label + " = " + contrast(a, b).toFixed(2));
});
test("R10: gold heading span contrast on cream (large text, needs >= 3:1)", () => {
  // Use the colour the h1 span actually renders with (literal hex or var).
  const m = style.match(/h1\s+span\s*\{[^}]*color\s*:\s*(#[0-9a-f]{6}|var\(--([a-z]+)\))/i);
  assert.ok(m, "h1 span colour not found");
  const col = m[2] ? v(m[2]) : m[1];
  const c = contrast(col, v("cream"));
  assert.ok(c >= 3, "heading span " + col + " on cream = " + c.toFixed(2));
});
test("R10: button and error have distinctive styling", () => {
  assert.match(style, /button\s*\{[^}]*background:var\(--red\)/);
  assert.match(style, /\.error\s*\{[^}]*border:3px solid var\(--red\)/);
  assert.match(html, /role="alert"/);
});
