// Bill splitter logic: all money in whole pennies.

function parseTotalPennies(text) {
  if (text === null || text === undefined) return { error: "Please enter the bill total." };
  var s = String(text).trim().replace(/^£/, "");
  if (s === "") return { error: "Please enter the bill total." };
  if (s.charAt(0) === "-") return { error: "The bill total can't be negative." };
  // Commas are only allowed as thousands separators (e.g. 1,234.50).
  if (s.indexOf(",") !== -1) {
    if (!/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) return { error: "The bill total must be a number, like 12.50." };
    s = s.replace(/,/g, "");
  }
  var m = /^(\d+)(?:\.(\d*))?$/.exec(s) || /^()\.(\d+)$/.exec(s);
  if (!m) return { error: "The bill total must be a number, like 12.50." };
  var pounds = m[1] || "0";
  var frac = m[2] || "";
  if (frac.length > 2) return { error: "The bill total can have at most 2 decimal places." };
  frac = (frac + "00").slice(0, 2);
  var pennies = parseInt(pounds, 10) * 100 + parseInt(frac, 10);
  if (!Number.isSafeInteger(pennies)) return { error: "The bill total is too large." };
  return { pennies: pennies };
}

function parsePeople(text) {
  if (text === null || text === undefined) return { error: "Please enter the number of people." };
  var s = String(text).trim();
  if (s === "") return { error: "Please enter the number of people." };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { error: "The number of people must be a whole number, like 3." };
  var n = Number(s);
  if (n < 0) return { error: "The number of people can't be negative." };
  if (!Number.isInteger(n)) return { error: "The number of people must be a whole number, like 3." };
  if (n === 0) return { error: "The number of people must be at least 1." };
  if (!Number.isSafeInteger(n)) return { error: "The number of people is too large." };
  return { people: n };
}

// Fair split: the first (total % people) people get 1p extra.
function splitPennies(totalPennies, people) {
  var base = Math.floor(totalPennies / people);
  var extra = totalPennies % people;
  var shares = [];
  for (var i = 0; i < people; i++) shares.push(base + (i < extra ? 1 : 0));
  return shares;
}

function formatPennies(p) {
  var pounds = Math.floor(p / 100);
  var pence = p % 100;
  return "£" + pounds.toLocaleString("en-GB") + "." + (pence < 10 ? "0" : "") + pence;
}

// One-stop function for the page: returns { error } or { shares: [...strings], pennies: [...] }.
function splitBill(totalText, peopleText) {
  var t = parseTotalPennies(totalText);
  if (t.error) return { error: t.error };
  var p = parsePeople(peopleText);
  if (p.error) return { error: p.error };
  if (p.people > 10000) return { error: "That's a lot of people! Please use 10,000 or fewer." };
  var pennies = splitPennies(t.pennies, p.people);
  return { pennies: pennies, shares: pennies.map(formatPennies) };
}

if (typeof module !== "undefined") module.exports = { parseTotalPennies, parsePeople, splitPennies, formatPennies, splitBill };
