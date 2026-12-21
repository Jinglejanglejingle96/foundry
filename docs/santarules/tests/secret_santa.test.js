// Tests for app/ against REQUIREMENTS.md. Run: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const APP = path.join(__dirname, "..", "app");
const L = require(path.join(APP, "logic.js"));
const HTML = fs.readFileSync(path.join(APP, "index.html"), "utf8");

// ---------- helpers ----------
function checkDraw(res, names, forbiddenPairs) {
  assert.ok(!res.error, "unexpected error: " + res.error);
  assert.equal(res.pairs.length, names.length, "one pair per person");
  const givers = res.pairs.map(p => p[0]), receivers = res.pairs.map(p => p[1]);
  assert.deepEqual([...givers].sort(), [...names].sort(), "everyone gives exactly once");
  assert.deepEqual([...receivers].sort(), [...names].sort(), "everyone receives exactly once");
  for (const [g, r] of res.pairs) {
    assert.notEqual(g, r, "nobody draws themselves");
    for (const [fg, fr] of forbiddenPairs || []) {
      assert.ok(!(g === fg && r === fr), `rule broken: ${g} -> ${r}`);
    }
  }
}

// Minimal fake DOM that is enough to run the page's inline script.
function makePage(namesValue, rulesValue) {
  function el(tag) {
    return {
      tagName: tag, children: [], className: "", _text: "", listeners: {},
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(t, f) { this.listeners[t] = f; },
      set textContent(v) { this._text = String(v); this.children = []; },
      get textContent() { return this._text + this.children.map(c => c.textContent).join(""); },
    };
  }
  const els = { names: el("textarea"), rules: el("textarea"), draw: el("button"), result: el("div") };
  els.names.value = namesValue; els.rules.value = rulesValue;
  const document = {
    getElementById: id => els[id],
    createElement: t => el(t),
    createTextNode: t => ({ textContent: String(t) }),
  };
  const ctx = vm.createContext({ document, Math, String });
  vm.runInContext(fs.readFileSync(path.join(APP, "logic.js"), "utf8"), ctx);
  const inline = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(inline.length, 1, "expected exactly one inline script");
  vm.runInContext(inline[0], ctx);
  return { els, click: () => els.draw.listeners.click() };
}

// ---------- R1 Files and layout ----------
test("R1: app consists of index.html and logic.js", () => {
  assert.deepEqual(fs.readdirSync(APP).sort(), ["index.html", "logic.js"]);
});
test("R1: page has names box, rules box, Draw button, result area", () => {
  assert.match(HTML, /<textarea[^>]*id="names"/);
  assert.match(HTML, /<textarea[^>]*id="rules"/);
  assert.match(HTML, /<button[^>]*id="draw"[^>]*>[\s\S]*?Draw\s*<\/button>/);
  assert.match(HTML, /<div[^>]*id="result"/);
});
test("R1: no outside files, images or internet resources", () => {
  assert.doesNotMatch(HTML, /https?:\/\//i, "no URLs");
  assert.doesNotMatch(HTML, /<link\b/i, "no <link>");
  assert.doesNotMatch(HTML, /<img\b|<iframe\b|<object\b|<embed\b|@import|url\(/i, "no images/imports");
  const srcs = [...HTML.matchAll(/\bsrc\s*=\s*"([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual(srcs, ["logic.js"], "only local logic.js is loaded");
  const js = fs.readFileSync(path.join(APP, "logic.js"), "utf8");
  assert.doesNotMatch(js, /https?:\/\/|fetch\(|XMLHttpRequest|import\(/);
});

// ---------- R2 Cleaning up names ----------
test("R2: trims spaces and ignores blank lines", () => {
  const p = L.parseNames("  Anna  \n\n   \nBen\t\n\r\n Chloe");
  assert.deepEqual(p.names, ["Anna", "Ben", "Chloe"]);
});
test("R2: names compared ignoring case (anna == Anna)", () => {
  const p = L.parseNames("Anna\nanna\nBen\nChloe");
  assert.ok(p.error);
  // rules also match case-insensitively
  const r = L.secretSanta("Anna\nBen\nChloe\nDavid", "anna and BEN");
  assert.ok(!r.error, r.error);
  for (const [g, rc] of r.pairs) assert.ok(!(g === "Anna" && rc === "Ben") && !(g === "Ben" && rc === "Anna"));
});

// ---------- R3 Name errors ----------
test("R3: fewer than 3 names after cleanup -> clear error, no draw", () => {
  for (const t of ["", "Anna", "Anna\nBen", "  Anna \n\n  \n Ben  \n"]) {
    const r = L.secretSanta(t, "");
    assert.ok(r.error, "error for " + JSON.stringify(t));
    assert.match(r.error, /at least 3/i);
    assert.equal(r.pairs, undefined);
  }
});
test("R3: duplicate name -> error names the duplicate, no draw", () => {
  const r = L.secretSanta("Anna\nBen\nChloe\nben", "");
  assert.ok(r.error);
  assert.match(r.error, /duplicate/i);
  assert.match(r.error, /ben/i);
  assert.equal(r.pairs, undefined);
});

// ---------- R4 Reading rules ----------
const N = ["Anna", "Ben", "Chloe", "David"];
test("R4: 'A and B' forbids both directions", () => {
  const r = L.parseRules("Anna and Ben", N);
  assert.deepEqual(r.forbidden.map(String).sort(), ["0,1", "1,0"]);
});
test("R4: 'X -> Y' forbids one direction only", () => {
  const r = L.parseRules("Chloe -> David", N);
  assert.deepEqual(r.forbidden, [[2, 3]]);
});
test("R4: extra spaces allowed, blank rule lines ignored", () => {
  const r = L.parseRules("\n   Anna    and    Ben   \n\n  Chloe->David \n\t\n  David   ->   Anna\n", N);
  assert.ok(!r.error, r.error);
  assert.deepEqual(r.forbidden.map(String).sort(), ["0,1", "1,0", "2,3", "3,0"]);
});

// ---------- R5 Rule errors ----------
test("R5: unknown format (e.g. 'A or B') -> error, no draw", () => {
  for (const bad of ["Anna or Ben", "Anna", "Anna Ben", "Anna <- Ben", "Anna ->", "and Ben"]) {
    const r = L.secretSanta(N.join("\n"), bad);
    assert.ok(r.error, "expected error for " + JSON.stringify(bad));
    assert.equal(r.pairs, undefined);
  }
});
test("R5: rule naming someone not in list -> error names them, no draw", () => {
  const r1 = L.secretSanta(N.join("\n"), "Anna and Zoe");
  assert.match(r1.error, /Zoe/); assert.equal(r1.pairs, undefined);
  const r2 = L.secretSanta(N.join("\n"), "Xavier -> Ben");
  assert.match(r2.error, /Xavier/); assert.equal(r2.pairs, undefined);
});
test("R5: same person twice -> error, no draw", () => {
  for (const bad of ["Anna and Anna", "Anna and anna", "Ben -> Ben"]) {
    const r = L.secretSanta(N.join("\n"), bad);
    assert.ok(r.error, bad); assert.match(r.error, /same person/i); assert.equal(r.pairs, undefined);
  }
});

// ---------- R6 Basic draw rules ----------
test("R6: 1,000 draws each for groups of 3, 4, 5, 8, 12", () => {
  for (const size of [3, 4, 5, 8, 12]) {
    const names = Array.from({ length: size }, (_, i) => "P" + i);
    for (let i = 0; i < 1000; i++) checkDraw(L.secretSanta(names.join("\n"), ""), names);
  }
});

// ---------- R7 Rules are followed ----------
test("R7: 1,000 draws with mixed rules never break a rule", () => {
  const names = ["Anna", "Ben", "Chloe", "David", "Emma", "Finn", "Gina"];
  const rules = "Anna and Ben\nChloe -> David\n  Emma  and  Finn \nGina->Anna\nDavid -> Chloe\nben -> gina";
  const forb = [["Anna", "Ben"], ["Ben", "Anna"], ["Chloe", "David"], ["Emma", "Finn"],
    ["Finn", "Emma"], ["Gina", "Anna"], ["David", "Chloe"], ["Ben", "Gina"]];
  for (let i = 0; i < 1000; i++) checkDraw(L.secretSanta(names.join("\n"), rules), names, forb);
});
test("R7: 1,000 draws with mixed rules, group of 3 (only one valid draw)", () => {
  const names = ["A", "B", "C"];
  // A->B forbidden leaves only A->C, C->B, B->A
  for (let i = 0; i < 1000; i++) {
    const r = L.secretSanta("A\nB\nC", "A -> B");
    checkDraw(r, names, [["A", "B"]]);
    assert.deepEqual(r.pairs, [["A", "C"], ["B", "A"], ["C", "B"]]);
  }
});

// ---------- R8 Fair and random ----------
test("R8: 4 people + rules: each hand-listed valid draw equally likely (10,000 draws, chi-square)", () => {
  // People A,B,C,D. Rules: 'A and B', 'C -> D'.
  // By hand: A and B must give to C/D; C and D must give to A/B. Valid draws (A,B,C,D receivers):
  const valid = ["CDAB", "CDBA", "DCAB", "DCBA"];
  const counts = Object.fromEntries(valid.map(v => [v, 0]));
  const runs = 10000;
  for (let i = 0; i < runs; i++) {
    const r = L.secretSanta("A\nB\nC\nD", "A and B\nC -> D");
    const key = r.pairs.map(p => p[1]).join("");
    assert.ok(key in counts, "draw outside hand-made list: " + key);
    counts[key]++;
  }
  const exp = runs / valid.length;
  const chi2 = valid.reduce((s, v) => s + (counts[v] - exp) ** 2 / exp, 0);
  // df=3, critical value at p=0.001 is 16.27
  assert.ok(chi2 < 16.27, `not uniform: chi2=${chi2.toFixed(2)} counts=${JSON.stringify(counts)}`);
});
test("R8: 5 people + rules, uniform over all valid draws (brute-force enumeration)", () => {
  const n = 5, rulesText = "P0 and P1\nP2 -> P3\nP4 -> P0";
  const names = Array.from({ length: n }, (_, i) => "P" + i);
  const forb = new Set(["0,1", "1,0", "2,3", "4,0"]);
  const valid = [];
  (function perm(a, k) {
    if (k === n) { if (a.every((r, g) => r !== g && !forb.has(g + "," + r))) valid.push(a.join("")); return; }
    for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; }
  })([0, 1, 2, 3, 4], 0);
  const counts = Object.fromEntries(valid.map(v => [v, 0]));
  const runs = 20000;
  for (let i = 0; i < runs; i++) {
    const r = L.secretSanta(names.join("\n"), rulesText);
    const key = r.pairs.map(p => p[1].slice(1)).join("");
    assert.ok(key in counts, "invalid draw " + key);
    counts[key]++;
  }
  const k = valid.length, exp = runs / k;
  const chi2 = valid.reduce((s, v) => s + (counts[v] - exp) ** 2 / exp, 0);
  // Generous bound: mean df + 5*sqrt(2*df) (~p<1e-4)
  const bound = (k - 1) + 5 * Math.sqrt(2 * (k - 1));
  assert.ok(chi2 < bound, `k=${k} chi2=${chi2.toFixed(1)} bound=${bound.toFixed(1)}`);
});
test("R8: each press gives a fresh draw (repeated clicks vary)", () => {
  const page = makePage("Anna\nBen\nChloe\nDavid\nEmma", "");
  const seen = new Set();
  for (let i = 0; i < 50; i++) { page.click(); seen.add(page.els.result.textContent); }
  assert.ok(seen.size > 5, "only " + seen.size + " distinct results in 50 presses");
});

// ---------- R9 Impossible rules ----------
test("R9: 3 people where 'A and B' blocks everything -> 'no draw fits the rules', no partial result", () => {
  const r = L.secretSanta("A\nB\nC", "A and B");
  assert.ok(r.error);
  assert.match(r.error, /no draw fits the rules/i);
  assert.equal(r.pairs, undefined);
});
test("R9: impossible rules for 20 people answered within 1 second", () => {
  const names = Array.from({ length: 20 }, (_, i) => "P" + i);
  // P0 may give to nobody.
  const rules = names.slice(1).map(x => "P0 -> " + x).join("\n");
  const t0 = performance.now();
  const r = L.secretSanta(names.join("\n"), rules);
  const ms = performance.now() - t0;
  assert.match(r.error || "", /no draw fits the rules/i);
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});
test("R9: subtle impossible case (Hall violation) for 20 people within 1 second", () => {
  const names = Array.from({ length: 20 }, (_, i) => "P" + i);
  // P0,P1,P2 may each only give to P3 or P4 -> 3 givers, 2 receivers: impossible.
  const lines = [];
  for (const g of [0, 1, 2]) for (let r = 0; r < 20; r++) if (r !== g && r !== 3 && r !== 4) lines.push(`P${g} -> P${r}`);
  const t0 = performance.now();
  const r = L.secretSanta(names.join("\n"), lines.join("\n"));
  const ms = performance.now() - t0;
  assert.match(r.error || "", /no draw fits the rules/i);
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});
test("R9: feasible tight rules for 20 people also answered within 1 second", () => {
  const names = Array.from({ length: 20 }, (_, i) => "P" + i);
  const lines = [];
  for (let g = 0; g < 20; g++) for (let r = 0; r < 20; r++)
    if (r !== g && r !== (g + 1) % 20 && r !== (g + 2) % 20) lines.push(`P${g} -> P${r}`);
  const forb = lines.map(l => l.split(" -> "));
  const t0 = performance.now();
  const r = L.secretSanta(names.join("\n"), lines.join("\n"));
  const ms = performance.now() - t0;
  checkDraw(r, names, forb);
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});
test("R9: page shows the message and no result list for impossible rules", () => {
  const page = makePage("A\nB\nC", "A and B");
  page.click();
  const kids = page.els.result.children;
  assert.equal(kids.length, 1);
  assert.equal(kids[0].className, "error");
  assert.match(kids[0].textContent, /no draw fits the rules/i);
});

// ---------- R10 Results and look ----------
test("R10: result shows one 'Giver → Receiver' line per person", () => {
  const names = ["Anna", "Ben", "Chloe", "David", "Emma"];
  const page = makePage(names.join("\n"), "Anna and Ben\nChloe -> David");
  page.click();
  const ul = page.els.result.children[0];
  assert.equal(ul.className, "pairs");
  assert.equal(ul.children.length, names.length);
  const lines = ul.children.map(li => li.textContent);
  for (const line of lines) assert.match(line, /^\S.* → \S.*$/);
  assert.deepEqual(lines.map(l => l.split(" → ")[0]).sort(), [...names].sort());
});
test("R10: errors are styled differently from results", () => {
  const page = makePage("Anna\nBen", "");
  page.click();
  assert.equal(page.els.result.children[0].className, "error");
  const errCss = HTML.match(/\.error\s*\{([^}]*)\}/)[1];
  const pairsCss = HTML.match(/\.pairs\s*\{([^}]*)\}/)[1];
  assert.notEqual(errCss.trim(), pairsCss.trim());
  assert.match(errCss, /background/); assert.match(errCss, /border/);
});
test("R10: Christmas colours via CSS only, no image files", () => {
  const css = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
  const colours = (css.match(/#[0-9a-f]{3,6}\b/gi) || []).map(c => c.toLowerCase());
  assert.ok(colours.includes("#b3001b"), "red");
  assert.ok(colours.some(c => ["#146c43", "#0f5132"].includes(c)), "green");
  assert.ok(colours.includes("#d4af37"), "gold");
  assert.ok(colours.some(c => ["#fff", "#fffdf5"].includes(c)), "white");
  assert.doesNotMatch(css, /url\(/i);
  assert.ok(fs.readdirSync(APP).every(f => !/\.(png|jpe?g|gif|svg|webp|ico)$/i.test(f)));
});
