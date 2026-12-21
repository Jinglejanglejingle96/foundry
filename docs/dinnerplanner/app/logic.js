// Christmas dinner timing planner: pure scheduling logic (no DOM).
// Times are whole minutes after 00:00 on serving day.

var OVEN_SHELVES = 2;
var HOB_RINGS = 4;
var MAX_TEMP_GAP = 20;
var MAX_PERMUTE = 7; // try every order up to this many dishes per appliance

function parseTime(text) {
  var m = /^\s*([01]?\d|2[0-3]):([0-5]\d)\s*$/.exec(text == null ? "" : String(text));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function formatTime(mins) {
  var h = Math.floor(mins / 60), m = mins % 60;
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

// Plain decimal numbers only: rejects "Infinity", "1e2", "0x10" and friends.
var PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

// Returns {value} or {problem} for a whole-number field.
function readWhole(raw, allowZero) {
  var s = raw == null ? "" : String(raw).trim();
  if (s === "") return { problem: "is blank" };
  if (!PLAIN_NUMBER.test(s)) return { problem: "is not a number" };
  var n = Number(s);
  if (n < 0) return { problem: "is negative" };
  if (n === 0 && !allowZero) return { problem: "must be more than zero" };
  if (Math.floor(n) !== n) return { problem: "is not a whole number" };
  return { value: n };
}

// Checks the raw input. Returns {errors:[...], serve, dishes} with clean values.
function validate(input) {
  var errors = [];
  var serve = parseTime(input && input.serveTime);
  if (!input || input.serveTime == null || String(input.serveTime).trim() === "") {
    errors.push("Please enter a serving time.");
  } else if (serve === null) {
    errors.push("Serving time \"" + input.serveTime + "\" is not a valid 24-hour HH:MM time.");
  }
  var raw = (input && input.dishes) || [];
  if (raw.length === 0) errors.push("Please add at least one dish.");
  var dishes = [];
  raw.forEach(function (d, i) {
    var label = "Dish " + (i + 1);
    var name = d.name == null ? "" : String(d.name).trim();
    if (name === "") errors.push(label + ": the name is blank.");
    else label = label + " (" + name + ")";
    var cook = readWhole(d.cook, false);
    if (cook.problem) errors.push(label + ": cooking time " + cook.problem + ".");
    var rest = readWhole(d.rest, true);
    if (rest.problem) errors.push(label + ": resting time " + rest.problem + ".");
    var place = d.place === "hob" ? "hob" : d.place === "oven" ? "oven" : null;
    if (!place) errors.push(label + ": choose Oven or Hob.");
    var temp = null;
    if (place === "oven") {
      var ts = d.temp == null ? "" : String(d.temp).trim();
      var t = Number(ts);
      if (ts === "") errors.push(label + ": oven temperature is missing.");
      else if (!PLAIN_NUMBER.test(ts) || !Number.isFinite(t)) errors.push(label + ": oven temperature is not a number.");
      else if (t <= 0) errors.push(label + ": oven temperature must be more than zero.");
      else temp = t;
    }
    dishes.push({ index: i, name: name, cook: cook.value, rest: rest.value, place: place, temp: temp });
  });
  return { errors: errors, serve: serve, dishes: dishes };
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end; // out at the same minute as in is fine
}

// Can slot (start,end,dish) join the already-valid placed list?
function fits(slot, placed, place) {
  var cap = place === "oven" ? OVEN_SHELVES : HOB_RINGS;
  var clashing = placed.filter(function (p) { return overlaps(slot, p); });
  if (place === "oven") {
    for (var i = 0; i < clashing.length; i++) {
      if (Math.abs(clashing[i].dish.temp - slot.dish.temp) > MAX_TEMP_GAP) return false;
    }
  }
  // Peak usage inside the slot happens at the slot start or at some placed start.
  var points = [slot.start].concat(clashing.map(function (p) { return p.start; }))
    .filter(function (t) { return t >= slot.start && t < slot.end; });
  for (var j = 0; j < points.length; j++) {
    var t = points[j], used = 0;
    clashing.forEach(function (p) { if (p.start <= t && t < p.end) used++; });
    if (used + 1 > cap) return false;
  }
  return true;
}

// The latest slot where dish d fits next to the placed dishes, or null.
function latestSlot(d, placed, serve, place) {
  var latestEnd = serve - d.rest;
  // Moving earlier, a slot can only become free when its end reaches a placed start.
  var ends = [latestEnd].concat(placed.map(function (p) { return p.start; })
    .filter(function (s) { return s < latestEnd; }))
    .sort(function (a, b) { return b - a; });
  for (var e = 0; e < ends.length; e++) {
    var slot = { dish: d, start: ends[e] - d.cook, end: ends[e], delay: latestEnd - ends[e] };
    if (slot.start < 0) return null; // earlier ends only start earlier still
    if (fits(slot, placed, place)) return slot;
  }
  return null;
}

// Places dishes in the given order, each as late as possible. Returns
// {placed, extra} or {failed: dish}.
function placeInOrder(order, serve, place) {
  var placed = [], extra = 0;
  for (var k = 0; k < order.length; k++) {
    var chosen = latestSlot(order[k], placed, serve, place);
    if (!chosen) return { failed: order[k], placed: placed };
    extra += chosen.delay;
    placed.push(chosen);
  }
  return { placed: placed, extra: extra };
}

// Any valid plan can be rebuilt by placing its dishes one by one (latest end
// first), each as late as possible. So searching every order is a complete
// search. Backtracking with two prunes keeps it fast:
//  - forward check: if any remaining dish already has no slot, back up
//    (placing more dishes never frees space);
//  - identical dishes (same cook, rest, temperature) are tried only once per step.
// Returns {placed, extra}, null if no plan exists, or {tooBig:true}.
var SEARCH_LIMIT = 200000;
function searchAnyPlan(dishes, serve, place) {
  var nodes = 0;
  function dfs(placed, remaining, extra) {
    if (remaining.length === 0) return { placed: placed, extra: extra };
    if (++nodes > SEARCH_LIMIT) throw { tooBig: true };
    var options = [];
    for (var i = 0; i < remaining.length; i++) {
      var slot = latestSlot(remaining[i], placed, serve, place);
      if (!slot) return null;
      options.push({ slot: slot, i: i });
    }
    options.sort(function (a, b) {
      return b.slot.end - a.slot.end || b.slot.dish.cook - a.slot.dish.cook || a.i - b.i;
    });
    var tried = {};
    for (var k = 0; k < options.length; k++) {
      var d = options[k].slot.dish, key = d.cook + "|" + d.rest + "|" + d.temp;
      if (tried[key]) continue;
      tried[key] = true;
      var rest = remaining.slice(0, options[k].i).concat(remaining.slice(options[k].i + 1));
      var found = dfs(placed.concat([options[k].slot]), rest, extra + options[k].slot.delay);
      if (found) return found;
    }
    return null;
  }
  try { return dfs([], dishes, 0); } catch (e) { if (e && e.tooBig) return { tooBig: true }; throw e; }
}

function permutations(list) {
  if (list.length <= 1) return [list.slice()];
  var out = [];
  list.forEach(function (x, i) {
    var rest = list.slice(0, i).concat(list.slice(i + 1));
    permutations(rest).forEach(function (p) { out.push([x].concat(p)); });
  });
  return out;
}

// Schedules one appliance. Picks the order with the least extra resting.
function scheduleAppliance(dishes, serve, place) {
  if (dishes.length === 0) return { placed: [] };
  if (dishes.length > MAX_PERMUTE) {
    // Too many to score every order: find a plan with a complete search instead.
    var plain = placeInOrder(dishes, serve, place);
    if (!plain.failed && plain.extra === 0) return plain;
    var found = searchAnyPlan(dishes, serve, place);
    if (found && found.tooBig) return { tooBig: true };
    if (found) return found;
    if (!plain.failed) return plain;
    return { failed: plain.failed || dishes[0], placedSoFar: plain.placed };
  }
  var orders = permutations(dishes);
  var best = null, firstFail = null;
  orders.forEach(function (order) {
    var r = placeInOrder(order, serve, place);
    if (r.failed) { if (!firstFail) firstFail = r; return; }
    if (!best || r.extra < best.extra) best = r;
  });
  if (best) return best;
  return { failed: firstFail.failed, placedSoFar: firstFail.placed };
}

function clashMessage(fail, serve, place) {
  var d = fail.failed;
  var ideal = { dish: d, start: serve - d.rest - d.cook, end: serve - d.rest };
  if (ideal.start < 0) {
    return d.name + " can't fit: it would have to go in before 00:00 (" +
      (d.cook + d.rest) + " min of cooking and resting before " + formatTime(serve) + ").";
  }
  var names = fail.placedSoFar.filter(function (p) {
    return p.start < ideal.end; // anything it would have to dodge going earlier
  }).map(function (p) { return p.dish.name; });
  var what = place === "oven" ? "the oven (2 shelves, temperatures within 20 °C)" : "the hob (4 rings)";
  return "Can't fit everything in " + what + ": " + d.name +
    (names.length ? " clashes with " + names.join(", ") : "") +
    " and can't be moved early enough without starting before 00:00.";
}

// Main entry: returns {ok:true, steps:[{time, text}], slots} or {ok:false, errors}.
function planSchedule(input) {
  var v = validate(input);
  if (v.errors.length) return { ok: false, errors: v.errors };
  var slots = [], errors = [];
  ["oven", "hob"].forEach(function (place) {
    var group = v.dishes.filter(function (d) { return d.place === place; });
    var r = scheduleAppliance(group, v.serve, place);
    if (r.tooBig) errors.push("Too many " + place + " dishes to check every arrangement. Please remove some " + place + " dishes and try again.");
    else if (r.failed) errors.push(clashMessage(r, v.serve, place));
    else slots = slots.concat(r.placed);
  });
  if (errors.length) return { ok: false, errors: errors };

  var steps = [];
  slots.forEach(function (s) {
    var d = s.dish;
    steps.push({ time: s.start, dish: d.index, seq: 0,
      text: d.place === "oven" ? "Put " + d.name + " in oven (" + d.temp + " °C)" : "Put " + d.name + " on hob" });
    steps.push({ time: s.end, dish: d.index, seq: 1, text: "Take " + d.name + " out" });
    if (s.delay > 0) {
      steps.push({ time: s.end, dish: d.index, seq: 2,
        text: "Cover " + d.name + " with foil: rests " + s.delay + " min longer" });
    }
  });
  steps.push({ time: v.serve, dish: Infinity, seq: 0, text: "Serve" });
  steps.sort(function (a, b) { return a.time - b.time || a.dish - b.dish || a.seq - b.seq; });
  slots.sort(function (a, b) { return a.dish.index - b.dish.index; });
  return {
    ok: true,
    steps: steps.map(function (s) { return { time: formatTime(s.time), text: s.text }; }),
    slots: slots.map(function (s) {
      return { name: s.dish.name, place: s.dish.place, temp: s.dish.temp,
        start: s.start, end: s.end, rest: s.dish.rest + s.delay, extraRest: s.delay };
    })
  };
}

// Independent checker for rule 10. Returns a list of problems (empty = valid).
function checkSchedule(input, result) {
  var v = validate(input), problems = [];
  if (!result.ok) return ["no schedule"];
  v.dishes.forEach(function (d) {
    var s = result.slots.filter(function (x) { return x.name === d.name && x.place === d.place; })[0];
    if (!s) { problems.push(d.name + " is never put in"); return; }
    if (s.start < 0) problems.push(d.name + " goes in before 00:00");
    if (s.end - s.start !== d.cook) problems.push(d.name + " cooks the wrong time");
    if (s.end + s.rest !== v.serve) problems.push(d.name + " does not finish resting at serving time");
    if (s.rest < d.rest) problems.push(d.name + " rests too little");
  });
  for (var t = 0; t < 24 * 60; t++) {
    var on = result.slots.filter(function (s) { return s.start <= t && t < s.end; });
    var oven = on.filter(function (s) { return s.place === "oven"; });
    var hob = on.filter(function (s) { return s.place === "hob"; });
    if (oven.length > OVEN_SHELVES) problems.push(formatTime(t) + ": more than 2 dishes in oven");
    var temps = oven.map(function (s) { return s.temp; });
    if (temps.length && Math.max.apply(null, temps) - Math.min.apply(null, temps) > MAX_TEMP_GAP)
      problems.push(formatTime(t) + ": oven temperature gap over 20 °C");
    if (hob.length > HOB_RINGS) problems.push(formatTime(t) + ": more than 4 dishes on hob");
  }
  return problems;
}

if (typeof module !== "undefined") {
  module.exports = { parseTime: parseTime, formatTime: formatTime, validate: validate,
    planSchedule: planSchedule, checkSchedule: checkSchedule };
}
