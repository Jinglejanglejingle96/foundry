// Christmas gift budget optimiser - pure logic (no DOM).
"use strict";

var MONEY_RE = /^(\d+)(?:\.(\d{1,2}))?$/;

// "12.5" -> 1250 pence, or null if not a valid money string (max 2 decimals).
function parsePence(text) {
  var m = MONEY_RE.exec(String(text).trim());
  if (!m) return null;
  var frac = (m[2] || "").padEnd(2, "0");
  return parseInt(m[1], 10) * 100 + parseInt(frac, 10);
}

function formatPounds(pence) {
  var p = Math.round(pence);
  var sign = p < 0 ? "-" : "";
  p = Math.abs(p);
  return sign + "\u00a3" + Math.floor(p / 100) + "." + String(p % 100).padStart(2, "0");
}

function parseBudget(text) {
  var t = String(text == null ? "" : text).trim();
  if (t === "") return { error: "Please enter a budget." };
  var p = parsePence(t);
  if (p === null) return { error: "Budget \"" + t + "\" is not a valid amount. Use pounds, e.g. 50 or 49.99." };
  if (p <= 0) return { error: "Budget must be more than \u00a30.00." };
  return { pence: p };
}

// Returns { gifts: [...] } or { error: "..." }.
function parseGifts(text) {
  var lines = String(text == null ? "" : text).split(/\r?\n/);
  var gifts = [];
  for (var i = 0; i < lines.length; i++) {
    var raw = lines[i];
    var line = raw.trim();
    var where = "Line " + (i + 1) + " (\"" + line + "\")";
    if (line === "") continue;
    var colon = line.indexOf(":");
    if (colon === -1) return { error: where + ": missing \":\". Use Person: gift name, price, joy." };
    var person = line.slice(0, colon).trim();
    if (person === "") return { error: where + ": the person is empty." };
    var parts = line.slice(colon + 1).split(",");
    if (parts.length < 3) return { error: where + ": needs gift name, price and joy separated by commas." };
    var joyText = parts[parts.length - 1].trim();
    var priceText = parts[parts.length - 2].trim();
    var name = parts.slice(0, parts.length - 2).join(",").trim();
    if (name.replace(/[\s,]/g, "") === "") return { error: where + ": the gift name is empty." };
    var pence = parsePence(priceText);
    if (pence === null || pence <= 0) {
      return { error: where + ": price \"" + priceText + "\" must be a positive amount with at most 2 decimal places." };
    }
    if (!/^\d+$/.test(joyText) || +joyText < 1 || +joyText > 10) {
      return { error: where + ": joy \"" + joyText + "\" must be a whole number from 1 to 10." };
    }
    gifts.push({ line: i + 1, person: person, name: name, pence: pence, joy: parseInt(joyText, 10) });
  }
  return { gifts: gifts };
}

// Exact group knapsack: at most one gift per person (case-insensitive),
// total pence <= budget, maximise joy (ties: spend less).
// DP over total joy -> minimum cost; joy <= 10 per person keeps it small.
function pickGifts(gifts, budgetPence) {
  var groups = [], index = {};
  gifts.forEach(function (g) {
    var key = g.person.toLowerCase();
    if (!(key in index)) { index[key] = groups.length; groups.push([]); }
    groups[index[key]].push(g);
  });
  var maxJoy = 0;
  groups.forEach(function (gr) { maxJoy += Math.max.apply(null, gr.map(function (g) { return g.joy; })); });

  var INF = Infinity;
  var cost = new Array(maxJoy + 1).fill(INF);
  cost[0] = 0;
  var choice = []; // choice[k][j] = gift index in group k used to reach joy j (-1 = none)
  groups.forEach(function (gr) {
    var next = cost.slice();
    var pick = new Array(maxJoy + 1).fill(-1);
    for (var j = 0; j <= maxJoy; j++) {
      if (cost[j] === INF) continue;
      for (var t = 0; t < gr.length; t++) {
        var nj = j + gr[t].joy, nc = cost[j] + gr[t].pence;
        if (nc <= budgetPence && nc < next[nj]) { next[nj] = nc; pick[nj] = t; }
      }
    }
    choice.push(pick);
    cost = next;
  });

  var best = 0;
  for (var j = maxJoy; j >= 0; j--) if (cost[j] <= budgetPence) { best = j; break; }

  var chosen = [], jj = best;
  for (var k = groups.length - 1; k >= 0; k--) {
    var t = choice[k][jj];
    if (t !== -1) { chosen.unshift(groups[k][t]); jj -= groups[k][t].joy; }
  }
  var spent = chosen.reduce(function (s, g) { return s + g.pence; }, 0);
  return { chosen: chosen, totalJoy: best, spentPence: spent, leftPence: budgetPence - spent };
}

// Full pipeline used by the page.
function optimise(budgetText, giftsText) {
  var b = parseBudget(budgetText);
  if (b.error) return { error: b.error };
  var p = parseGifts(giftsText);
  if (p.error) return { error: p.error };
  if (p.gifts.length === 0) return { empty: true, message: "No gift ideas entered yet. Add one per line: Person: gift name, price, joy." };
  var r = pickGifts(p.gifts, b.pence);
  r.budgetPence = b.pence;
  if (r.chosen.length === 0) { r.empty = true; r.message = "No gift fits within your budget of " + formatPounds(b.pence) + "."; }
  return r;
}

if (typeof module !== "undefined") module.exports = {
  parsePence: parsePence, formatPounds: formatPounds, parseBudget: parseBudget,
  parseGifts: parseGifts, pickGifts: pickGifts, optimise: optimise
};
