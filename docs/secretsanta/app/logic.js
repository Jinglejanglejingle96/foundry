// Secret Santa logic: plain functions, testable in Node, loaded by the page.

// Split text into names: trim each line, drop blank lines (rule 3).
function parseNames(text) {
  return String(text)
    .split(/\r?\n/)
    .map(function (line) { return line.trim(); })
    .filter(function (line) { return line.length > 0; });
}

// Key for duplicate checks: case-insensitive, extra spaces ignored (rule 5).
function nameKey(name) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

// Returns an error message, or null if the list is OK (rules 4 and 5).
function validateNames(names) {
  if (names.length < 3) {
    return "Please enter at least 3 people (you entered " + names.length + ").";
  }
  var seen = {};
  for (var i = 0; i < names.length; i++) {
    var key = nameKey(names[i]);
    if (Object.prototype.hasOwnProperty.call(seen, key)) {
      return 'Duplicate name: "' + names[i] + '" appears more than once.';
    }
    seen[key] = true;
  }
  return null;
}

// Fisher-Yates shuffle (returns a new array).
function shuffle(list, random) {
  var a = list.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

// Draw pairs: shuffle receivers until nobody gets themselves (rules 6-8).
// Retrying gives every valid draw an equal chance; ~2.7 tries on average.
function drawPairs(names, random) {
  random = random || Math.random;
  var receivers;
  do {
    receivers = shuffle(names, random);
  } while (receivers.some(function (r, i) { return r === names[i]; }));
  return names.map(function (giver, i) {
    return { giver: giver, receiver: receivers[i] };
  });
}

// Full run from raw text: { error } or { pairs }.
function secretSanta(text, random) {
  var names = parseNames(text);
  var error = validateNames(names);
  if (error) return { error: error };
  return { pairs: drawPairs(names, random) };
}

if (typeof module !== "undefined") {
  module.exports = { parseNames, nameKey, validateNames, shuffle, drawPairs, secretSanta };
}
