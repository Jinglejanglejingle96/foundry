// Secret Santa drawer with rules — pure logic, no DOM.
// Works in the browser (<script src="logic.js">) and in Node (module.exports).

var MAX_EXACT = 20; // exact uniform sampling via subset DP up to this many people

function parseNames(text) {
  var names = [];
  var seen = {};
  var lines = String(text || "").split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var name = lines[i].trim();
    if (name === "") continue;
    var key = name.toLowerCase();
    if (seen[key] !== undefined) {
      return { error: 'Duplicate name: "' + name + '" appears more than once (names ignore capital letters).' };
    }
    seen[key] = names.length;
    names.push(name);
  }
  if (names.length < 3) {
    return { error: "Need at least 3 people, but only " + names.length + " name" + (names.length === 1 ? " was" : "s were") + " given." };
  }
  return { names: names };
}

// Returns { forbidden: [[giver, receiver], ...] } with indexes, or { error }.
function parseRules(text, names) {
  var index = {};
  for (var i = 0; i < names.length; i++) index[names[i].toLowerCase()] = i;
  var forbidden = [];
  var lines = String(text || "").split(/\r?\n/);
  for (var n = 0; n < lines.length; n++) {
    var line = lines[n].trim();
    if (line === "") continue;
    var m, kind;
    if ((m = line.match(/^(.+?)\s*->\s*(.+)$/))) kind = "->";
    else if ((m = line.match(/^(.+?)\s+and\s+(.+)$/i))) kind = "and";
    else {
      return { error: 'Rule "' + line + '" is not understood. Use "A and B" or "X -> Y".' };
    }
    var a = m[1].trim(), b = m[2].trim();
    if (!(a.toLowerCase() in index)) return { error: 'Rule "' + line + '" names "' + a + '", who is not in the list of people.' };
    if (!(b.toLowerCase() in index)) return { error: 'Rule "' + line + '" names "' + b + '", who is not in the list of people.' };
    var ia = index[a.toLowerCase()], ib = index[b.toLowerCase()];
    if (ia === ib) return { error: 'Rule "' + line + '" names the same person twice.' };
    forbidden.push([ia, ib]);
    if (kind === "and") forbidden.push([ib, ia]);
  }
  return { forbidden: forbidden };
}

// allowed[g][r] true if giver g may give to receiver r.
function buildAllowed(n, forbidden) {
  var allowed = [];
  for (var g = 0; g < n; g++) {
    allowed.push([]);
    for (var r = 0; r < n; r++) allowed[g].push(g !== r);
  }
  for (var k = 0; k < forbidden.length; k++) allowed[forbidden[k][0]][forbidden[k][1]] = false;
  return allowed;
}

// ways[mask] = number of ways to assign givers popcount(mask)..n-1 to the
// receivers NOT in mask. ways[0] = total number of valid draws.
function countTable(allowed) {
  var n = allowed.length, full = (1 << n) - 1;
  var ways = new Float64Array(1 << n);
  var pop = new Uint8Array(1 << n);
  var rowBits = [];
  for (var g0 = 0; g0 < n; g0++) {
    var bits = 0;
    for (var r0 = 0; r0 < n; r0++) if (allowed[g0][r0]) bits |= 1 << r0;
    rowBits.push(bits);
  }
  for (var m = 1; m <= full; m++) pop[m] = pop[m >> 1] + (m & 1);
  ways[full] = 1;
  for (var mask = full - 1; mask >= 0; mask--) {
    var free = rowBits[pop[mask]] & ~mask & full, total = 0;
    while (free) {
      var low = free & -free; // lowest free allowed receiver
      total += ways[mask | low];
      free ^= low;
    }
    ways[mask] = total;
  }
  return ways;
}

function countDraws(allowed) {
  return countTable(allowed)[0];
}

// Is there any perfect matching? (augmenting paths; used for large groups)
function hasPerfectMatching(allowed) {
  var n = allowed.length, matchR = [];
  for (var i = 0; i < n; i++) matchR.push(-1);
  function tryG(g, seen) {
    for (var r = 0; r < n; r++) {
      if (allowed[g][r] && !seen[r]) {
        seen[r] = true;
        if (matchR[r] === -1 || tryG(matchR[r], seen)) { matchR[r] = g; return true; }
      }
    }
    return false;
  }
  for (var g = 0; g < n; g++) if (!tryG(g, [])) return false;
  return true;
}

// Returns { assignment: [receiverIndex per giver] } or { error }.
function drawAssignment(allowed, rng) {
  rng = rng || Math.random;
  var n = allowed.length;
  var noFit = "No draw fits the rules. Please remove or change some rules.";
  if (n <= MAX_EXACT) {
    var ways = countTable(allowed);
    if (!(ways[0] > 0)) return { error: noFit };
    var mask = 0, out = [];
    for (var g = 0; g < n; g++) {
      var pick = rng() * ways[mask], chosen = -1;
      for (var r = 0; r < n; r++) {
        if (!(mask & (1 << r)) && allowed[g][r] && ways[mask | (1 << r)] > 0) {
          chosen = r; // remember last valid option (guards float rounding)
          pick -= ways[mask | (1 << r)];
          if (pick < 0) break;
        }
      }
      out.push(chosen);
      mask |= 1 << chosen;
    }
    return { assignment: out };
  }
  // Large group: check feasibility, then uniform rejection sampling.
  if (!hasPerfectMatching(allowed)) return { error: noFit };
  var perm = [];
  for (var i = 0; i < n; i++) perm.push(i);
  for (var tries = 0; tries < 200000; tries++) {
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(rng() * (j + 1)), t = perm[j]; perm[j] = perm[k]; perm[k] = t;
    }
    var ok = true;
    for (var x = 0; x < n && ok; x++) ok = allowed[x][perm[x]];
    if (ok) return { assignment: perm.slice() };
  }
  return { error: "The rules are too tight to pick a fair draw for this many people. Please loosen some rules." };
}

// Full pipeline used by the page. Returns { pairs: [[giver, receiver]...] } or { error }.
function secretSanta(namesText, rulesText, rng) {
  var p = parseNames(namesText);
  if (p.error) return { error: p.error };
  var rules = parseRules(rulesText, p.names);
  if (rules.error) return { error: rules.error };
  var allowed = buildAllowed(p.names.length, rules.forbidden);
  var d = drawAssignment(allowed, rng);
  if (d.error) return { error: d.error };
  var pairs = [];
  for (var g = 0; g < p.names.length; g++) pairs.push([p.names[g], p.names[d.assignment[g]]]);
  return { pairs: pairs };
}

if (typeof module !== "undefined") {
  module.exports = { parseNames: parseNames, parseRules: parseRules, buildAllowed: buildAllowed,
    countDraws: countDraws, hasPerfectMatching: hasPerfectMatching, drawAssignment: drawAssignment,
    secretSanta: secretSanta };
}
