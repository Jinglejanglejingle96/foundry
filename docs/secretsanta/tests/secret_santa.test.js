// Tests for app/ against REQUIREMENTS.md. Run: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const APP = path.join(__dirname, "..", "app");
const logicSrc = fs.readFileSync(path.join(APP, "logic.js"), "utf8");
const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
const L = require(path.join(APP, "logic.js"));

// Seeded RNG so that "random" tests are reproducible where needed.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assertValidDraw(names, pairs) {
  assert.equal(pairs.length, names.length, "one pair per person");
  const givers = pairs.map((p) => p.giver).sort();
  const receivers = pairs.map((p) => p.receiver).sort();
  assert.deepEqual(givers, [...names].sort(), "each name gives once");
  assert.deepEqual(receivers, [...names].sort(), "each name receives once");
  for (const p of pairs) assert.notEqual(p.giver, p.receiver, "no self-draw");
}

// ---- Minimal fake DOM to run the page's inline script ----
function makeEl(tag) {
  return {
    tagName: tag.toUpperCase(), children: [], className: "", _text: "", value: "",
    listeners: {}, innerHTMLWritten: false,
    get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); },
    set textContent(v) { this.children = []; this._text = String(v); },
    set innerHTML(v) { this.innerHTMLWritten = true; },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { this.listeners[ev] = fn; },
  };
}
function loadPage() {
  const els = { names: makeEl("textarea"), draw: makeEl("button"), output: makeEl("div") };
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: (t) => makeEl(t),
  };
  const ctx = vm.createContext({ document, Math, String, Object });
  vm.runInContext(logicSrc, ctx);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inline.length, 1, "expected one inline script");
  vm.runInContext(inline[0], ctx);
  return {
    els,
    draw(text) { els.names.value = text; els.draw.listeners.click(); return els.output; },
  };
}

// ---- Contrast helpers (WCAG) ----
function lum(hex) {
  const n = hex.replace("#", "");
  const full = n.length === 3 ? n.split("").map((c) => c + c).join("") : n;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ===== R1 Files / offline =====
test("R1: app/ contains exactly index.html and logic.js", () => {
  assert.deepEqual(fs.readdirSync(APP).sort(), ["index.html", "logic.js"]);
});
test("R1: no external resources, no images", () => {
  for (const src of [html, logicSrc]) {
    assert.doesNotMatch(src, /https?:\/\//i, "no http(s) URLs");
    assert.doesNotMatch(src, /src\s*=\s*["']\/\//i, "no protocol-relative URLs");
    assert.doesNotMatch(src, /@import|url\(/i, "no CSS imports/url()");
  }
  assert.doesNotMatch(html, /<img|<link|<iframe|<object|<embed|<video|<audio|<svg/i);
  const scriptSrcs = [...html.matchAll(/<script[^>]*src=["']([^"']+)["']/gi)].map((m) => m[1]);
  assert.deepEqual(scriptSrcs, ["logic.js"]);
});

// ===== R2 Input =====
test("R2: page has a multi-line textarea and a draw button wired to a click", () => {
  assert.match(html, /<textarea[^>]*id="names"/);
  assert.match(html, /<button[^>]*id="draw"/);
  const page = loadPage();
  assert.equal(typeof page.els.draw.listeners.click, "function");
});

// ===== R3 Blank lines / trimming =====
test("R3: blank and whitespace-only lines ignored; names trimmed", () => {
  assert.deepEqual(L.parseNames("  Anna  \n\n   \n\tBen\t\r\nChloe\n \n"), ["Anna", "Ben", "Chloe"]);
});
test("R3: trimmed names are what appear in the draw", () => {
  const r = L.secretSanta("  Anna \n\n Ben\n   \nChloe   ");
  assertValidDraw(["Anna", "Ben", "Chloe"], r.pairs);
});
test("R3: whitespace-only lines do not count towards the minimum of 3", () => {
  assert.ok(L.secretSanta("Anna\n   \nBen\n\t\n").error);
});

// ===== R4 Too few people =====
test("R4: 0, 1, 2 names give a clear error and no pairs", () => {
  for (const t of ["", "Anna", "Anna\nBen", "\n\n  \n"]) {
    const r = L.secretSanta(t);
    assert.ok(r.error, `expected error for ${JSON.stringify(t)}`);
    assert.match(r.error, /at least 3/i);
    assert.equal(r.pairs, undefined);
  }
});
test("R4: exactly 3 names is accepted", () => {
  assert.ok(L.secretSanta("A\nB\nC").pairs);
});

// ===== R5 Duplicates =====
test("R5: exact duplicate blocked and named in the error", () => {
  const r = L.secretSanta("Anna\nBen\nChloe\nBen");
  assert.equal(r.pairs, undefined);
  assert.match(r.error, /duplicate/i);
  assert.match(r.error, /Ben/);
});
test("R5: case and extra spaces ignored ('Anna' vs 'anna ')", () => {
  for (const t of ["Anna\nBen\nanna ", "Anna\nBen\n  ANNA", "Anna Smith\nBen\nanna   smith"]) {
    const r = L.secretSanta(t);
    assert.equal(r.pairs, undefined, t);
    assert.match(r.error, /duplicate/i);
    assert.match(r.error, /anna/i);
  }
});
test("R5: different names are not wrongly flagged", () => {
  assert.equal(L.validateNames(["Ann", "Anna", "Annabel"]), null);
});
test("R5: names like __proto__ / constructor do not break duplicate check", () => {
  assert.equal(L.validateNames(["__proto__", "constructor", "toString"]), null);
  assert.match(L.validateNames(["constructor", "a", "Constructor"]), /duplicate/i);
});
test("R5: duplicate check applies even with fewer valid people? (too-few check first)", () => {
  // "Anna\nanna" — 2 names: either error is acceptable, but no draw must happen.
  assert.ok(L.secretSanta("Anna\nanna").error);
});

// ===== R6 + R7 No self-draw, one gift each way =====
test("R6/R7: 2000 draws over sizes 3..12 are all valid", () => {
  const rnd = mulberry32(42);
  for (let n = 3; n <= 12; n++) {
    const names = Array.from({ length: n }, (_, i) => "P" + i);
    for (let k = 0; k < 200; k++) assertValidDraw(names, L.drawPairs(names, rnd));
  }
});
test("R6/R7: large group (200 people) with default Math.random", () => {
  const names = Array.from({ length: 200 }, (_, i) => "Person " + i);
  assertValidDraw(names, L.secretSanta(names.join("\n")).pairs);
});

// ===== R8 Random each time =====
test("R8: 3 people — both valid derangements appear, nothing else", () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const r = L.secretSanta("A\nB\nC");
    assertValidDraw(["A", "B", "C"], r.pairs);
    seen.add(r.pairs.map((p) => p.receiver).join(""));
  }
  assert.deepEqual([...seen].sort(), ["BCA", "CAB"]);
});
test("R8: 5 people — many different results; roughly uniform over 44 derangements", () => {
  const counts = new Map();
  const N = 22000;
  for (let i = 0; i < N; i++) {
    const r = L.secretSanta("A\nB\nC\nD\nE");
    const key = r.pairs.map((p) => p.receiver).join("");
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  assert.equal(counts.size, 44, "all 44 derangements of 5 should appear");
  for (const [k, c] of counts) {
    assert.ok(c > 350 && c < 650, `derangement ${k} count ${c} far from expected 500`);
  }
});
test("R8: consecutive button presses on the page produce varying output", () => {
  const page = loadPage();
  const outs = new Set();
  for (let i = 0; i < 50; i++) outs.add(page.draw("A\nB\nC\nD\nE\nF").textContent);
  assert.ok(outs.size > 10, `only ${outs.size} distinct results in 50 presses`);
});

// ===== R9 Results and errors on the page =====
test("R9: results shown as 'Giver → Receiver', one per line item", () => {
  const page = loadPage();
  const out = page.draw("Anna\nBen\nChloe\nDan");
  const ul = out.children[0];
  assert.equal(out.children.length, 1);
  assert.equal(ul.tagName, "UL");
  assert.equal(ul.children.length, 4);
  for (const li of ul.children) {
    assert.equal(li.tagName, "LI");
    assert.match(li.textContent, /^\S.* \u2192 \S.*$/);
  }
});
test("R9: error shown on page", () => {
  const page = loadPage();
  const out = page.draw("Anna");
  assert.equal(out.children.length, 1);
  assert.match(out.children[0].textContent, /at least 3/i);
});
test("R9: each new draw or error replaces previous output", () => {
  const page = loadPage();
  page.draw("A\nB\nC");
  let out = page.draw("A\nB\nC\nD");
  assert.equal(out.children.length, 1);
  assert.equal(out.children[0].children.length, 4);
  out = page.draw("A\nA\nB");
  assert.equal(out.children.length, 1);
  assert.match(out.textContent, /duplicate/i);
  assert.doesNotMatch(out.textContent, /\u2192/);
  out = page.draw("X\nY\nZ");
  assert.equal(out.children.length, 1);
  assert.doesNotMatch(out.textContent, /duplicate/i);
});
test("R9: names rendered as plain text (no innerHTML anywhere)", () => {
  assert.doesNotMatch(html + logicSrc, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  const page = loadPage();
  const out = page.draw("<b>bold</b>\n<img src=x onerror=alert(1)>\nCarol");
  const text = out.textContent;
  assert.ok(text.includes("<b>bold</b>"));
  assert.ok(text.includes("<img src=x onerror=alert(1)>"));
  const all = [out, ...out.children, ...out.children.flatMap((c) => c.children)];
  assert.ok(all.every((e) => !e.innerHTMLWritten));
});
test("R9: duplicate error containing HTML is also plain text", () => {
  const page = loadPage();
  const out = page.draw("<b>\nBen\n<B>");
  assert.match(out.textContent, /<b>|<B>/);
});

// ===== R10 Festive look =====
test("R10: CSS only inside index.html; uses red, green and white/gold", () => {
  assert.match(html, /<style>[\s\S]*<\/style>/);
  assert.doesNotMatch(html, /<link/i);
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].toLowerCase();
  assert.match(css, /#b3121f/, "red");
  assert.match(css, /#0b5d1e/, "green");
  assert.match(css, /#d4af37|#fff/, "gold/white");
});
test("R10: key text/background pairs meet WCAG AA contrast (>= 4.5)", () => {
  const pairs = [
    ["#b3121f", "#fffdf6", "h1 on card"],
    ["#0b5d1e", "#fffdf6", "subtitle/label on card"],
    ["#ffffff", "#b3121f", "button text"],
    ["#ffffff", "#8e0e18", "button hover/focus"],
    ["#222222", "#eaf5ec", "result rows"],
    ["#8e0e18", "#fdecee", "error message"],
    ["#222222", "#ffffff", "textarea default"],
  ];
  for (const [fg, bg, what] of pairs) {
    const c = contrast(fg, bg);
    assert.ok(c >= 4.5, `${what}: ${c.toFixed(2)}`);
  }
});
