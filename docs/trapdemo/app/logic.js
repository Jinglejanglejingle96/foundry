// Bill splitter logic: all money handled as whole pence (BigInt) so no float errors.

function parseDecimal(value) {
  // Returns { n: BigInt, scale: BigInt } meaning n / 10^scale, or null if not a number >= 0.
  if (value === null || value === undefined) return null;
  var s = String(value).trim();
  var m = /^(\d*)(?:\.(\d+))?$/.exec(s);
  if (!m || (m[1] === "" && m[2] === undefined)) return null;
  var frac = m[2] || "";
  return { n: BigInt((m[1] || "0") + frac), scale: 10n ** BigInt(frac.length) };
}

function roundHalfUp(num, den) {
  // Nearest integer of num/den for num >= 0, den > 0; halves round up.
  return (2n * num + den) / (2n * den);
}

function toPence(d) {
  return roundHalfUp(d.n * 100n, d.scale);
}

function formatPounds(pence) {
  var p = BigInt(pence);
  var pounds = p / 100n;
  var rest = p % 100n;
  return "£" + pounds.toString() + "." + rest.toString().padStart(2, "0");
}

function parsePeople(value) {
  if (value === null || value === undefined) return null;
  var s = String(value).trim();
  if (!/^\d+$/.test(s)) return null;
  var n = Number(s);
  if (!Number.isSafeInteger(n) || n < 1) return null;
  return n;
}

// inputs: { bill, tip, tipType: "percent" | "fixed", people }
// Returns { ok: true, billPence, tipPence, totalPence, shares: [Number pence], formatted: [String] }
//      or { ok: false, error: String }
function splitBill(inputs) {
  inputs = inputs || {};
  var bill = parseDecimal(inputs.bill);
  if (!bill) return { ok: false, error: "Bill total must be a number of £0.00 or more." };

  var tipType = inputs.tipType === "fixed" ? "fixed" : inputs.tipType === "percent" ? "percent" : null;
  if (!tipType) return { ok: false, error: "Tip type must be 'percent' or 'fixed'." };

  var tip = parseDecimal(inputs.tip);
  if (!tip) {
    return { ok: false, error: tipType === "percent"
      ? "Tip percentage must be a number of 0 or more."
      : "Tip amount must be a number of £0.00 or more." };
  }

  var people = parsePeople(inputs.people);
  if (people === null) return { ok: false, error: "Number of people must be a whole number of at least 1." };

  var billPence = toPence(bill);
  var tipPence = tipType === "percent"
    ? roundHalfUp(billPence * tip.n, 100n * tip.scale)   // rounded before splitting
    : toPence(tip);
  var totalPence = billPence + tipPence;

  var count = BigInt(people);
  var base = totalPence / count;
  var leftover = totalPence % count;
  var shares = [];
  for (var i = 0n; i < count; i++) shares.push(Number(base + (i < leftover ? 1n : 0n)));

  return {
    ok: true,
    billPence: Number(billPence),
    tipPence: Number(tipPence),
    totalPence: Number(totalPence),
    shares: shares,
    formatted: shares.map(formatPounds)
  };
}

if (typeof module !== "undefined") module.exports = { splitBill, formatPounds, parseDecimal, parsePeople };
