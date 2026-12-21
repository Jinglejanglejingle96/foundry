// Christmas wrapping paper calculator - pure logic, no DOM.

// Check one size value. Returns null if OK, or an error message naming the field.
function validateSize(name, value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return name + " must not be empty.";
  }
  const n = Number(String(value).trim());
  if (!Number.isFinite(n)) return name + " must be a number.";
  if (n <= 0) return name + " must be greater than 0 cm.";
  return null;
}

// Validate several named fields; returns {ok, values, error}.
function parseSizes(fields) {
  const values = {};
  for (const [name, raw] of fields) {
    const err = validateSize(name, raw);
    if (err) return { ok: false, error: err };
    values[name] = Number(String(raw).trim());
  }
  return { ok: true, values };
}

// Paper for one box in cm2 (unrounded), 5 cm overlap on each seam.
function paperForBox(length, width, height) {
  return (2 * (width + height) + 5) * (length + height + 5);
}

// Sum of unrounded amounts. boxes: [{length, width, height}]
function totalPaper(boxes) {
  return boxes.reduce((sum, b) => sum + paperForBox(b.length, b.width, b.height), 0);
}

// Whole rolls needed, rounded up. Small tolerance guards float noise like 14000.000000001.
function rollsNeeded(total, rollWidth, rollLength) {
  if (total <= 0) return 0;
  const ratio = total / (rollWidth * rollLength);
  return Math.ceil(ratio - 1e-9);
}

// Round to nearest whole cm2 and format with thousands separators: 1125.4 -> "1,125".
function formatArea(cm2) {
  return String(Math.round(cm2)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

if (typeof module !== "undefined") {
  module.exports = { validateSize, parseSizes, paperForBox, totalPaper, rollsNeeded, formatArea };
}
