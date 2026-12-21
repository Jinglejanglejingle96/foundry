// Bill splitter logic: all money maths in whole pence.

// Parse a non-negative money/percent string with at most 2 decimals into hundredths (integer).
function parseHundredths(raw, label) {
  if (raw === undefined || raw === null) return { error: label + " is missing." };
  var s = String(raw).trim();
  if (s === "") return { error: label + " is empty. Please enter a number." };
  if (/^-/.test(s) && !isNaN(Number(s))) return { error: label + " cannot be negative." };
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(s)) return { error: label + " must be a number." };
  var parts = s.split(".");
  var frac = parts[1] || "";
  if (frac.length > 2) return { error: label + " can have at most 2 decimal places." };
  var whole = parts[0] === "" ? 0 : parseInt(parts[0], 10);
  var value = whole * 100 + parseInt((frac + "00").slice(0, 2), 10);
  if (!Number.isSafeInteger(value)) return { error: label + " is too large." };
  return { value: value };
}

// Limits keep every intermediate value far below 2^53, so the maths stays exact
// and the page never has to draw a huge list.
var MAX_TOTAL_PENCE = 1000000000;      // £10,000,000.00
var MAX_TIP_HUNDREDTHS = 100000;       // 1000%
var MAX_PEOPLE = 1000;

function parsePeople(raw) {
  if (raw === undefined || raw === null) return { error: "Number of people is missing." };
  var s = String(raw).trim();
  if (s === "") return { error: "Number of people is empty. Please enter a whole number." };
  if (!/^\d+$/.test(s)) {
    if (/^-/.test(s) && !isNaN(Number(s))) return { error: "Number of people cannot be negative." };
    if (/^\d*\.\d+$|^\d+\.\d*$/.test(s)) return { error: "Number of people must be a whole number (no fractions of a person)." };
    return { error: "Number of people must be a whole number written with digits only, like 3." };
  }
  if (s.length > 4) return { error: "Number of people can be at most " + MAX_PEOPLE + "." };
  var n = parseInt(s, 10);
  if (n === 0) return { error: "Number of people must be at least 1." };
  if (n > MAX_PEOPLE) return { error: "Number of people can be at most " + MAX_PEOPLE + "." };
  return { value: n };
}

// Tip is a percentage of the total, rounded to the nearest penny.
function tipPence(totalPence, tipPercentHundredths) {
  // totalPence * (pct/100), pct = hundredths/100  => totalPence * hundredths / 10000
  return Math.floor((totalPence * tipPercentHundredths + 5000) / 10000);
}

// Split pence into n shares; leftover pennies go to the first people.
function splitPence(pence, people) {
  var base = Math.floor(pence / people);
  var extra = pence - base * people;
  var shares = [];
  for (var i = 0; i < people; i++) shares.push(base + (i < extra ? 1 : 0));
  return shares;
}

function formatPounds(pence) {
  var p = Math.floor(pence / 100);
  var r = pence % 100;
  return "\u00a3" + p + "." + (r < 10 ? "0" : "") + r;
}

// Main entry: strings in, result or { error } out.
function splitBill(totalRaw, tipRaw, peopleRaw) {
  var t = parseHundredths(totalRaw, "Bill total");
  if (t.error) return { error: t.error };
  if (t.value > MAX_TOTAL_PENCE) return { error: "Bill total can be at most " + formatPounds(MAX_TOTAL_PENCE) + "." };
  var tp = parseHundredths(tipRaw, "Tip");
  if (tp.error) return { error: tp.error };
  if (tp.value > MAX_TIP_HUNDREDTHS) return { error: "Tip can be at most " + (MAX_TIP_HUNDREDTHS / 100) + "%." };
  var pp = parsePeople(peopleRaw);
  if (pp.error) return { error: pp.error };
  var tip = tipPence(t.value, tp.value);
  var grand = t.value + tip;
  if (!Number.isSafeInteger(tip) || !Number.isSafeInteger(grand)) return { error: "That amount is too large to split exactly." };
  var shares = splitPence(grand, pp.value);
  return {
    totalPence: t.value, tipPence: tip, grandPence: grand, shares: shares,
    formatted: { total: formatPounds(t.value), tip: formatPounds(tip), grand: formatPounds(grand), shares: shares.map(formatPounds) }
  };
}

if (typeof module !== "undefined") module.exports = { MAX_TOTAL_PENCE, MAX_TIP_HUNDREDTHS, MAX_PEOPLE, parseHundredths, parsePeople, tipPence, splitPence, formatPounds, splitBill };
