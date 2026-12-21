const L = require("./logic.js");
const assert = require("assert");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
t("10x10x10 box = 1125", () => assert.strictEqual(L.paperForBox(10,10,10), 1125));
t("decimals allowed", () => assert.strictEqual(L.paperForBox(12.5,10,10), (45)*(27.5)));
t("format 1125.4 -> 1,125", () => assert.strictEqual(L.formatArea(1125.4), "1,125"));
t("format 1125.5 -> 1,126", () => assert.strictEqual(L.formatArea(1125.5), "1,126"));
t("empty total 0", () => assert.strictEqual(L.formatArea(L.totalPaper([])), "0"));
t("total sums unrounded", () => {
  const b = {length:0.2,width:0.1,height:0.1}; // each 5.4*5.3 = 28.62 (shows 29)
  assert.strictEqual(L.formatArea(L.totalPaper([b,b])), "57"); // 57.24 -> 57, not 29+29=58
});
t("14000 -> 1 roll", () => assert.strictEqual(L.rollsNeeded(14000,70,200), 1));
t("14001 -> 2 rolls", () => assert.strictEqual(L.rollsNeeded(14001,70,200), 2));
t("0 -> 0 rolls", () => assert.strictEqual(L.rollsNeeded(0,70,200), 0));
t("height 0 rejected", () => assert.strictEqual(L.validateSize("Height", "0"), "Height must be greater than 0 cm."));
t("negative rejected", () => assert.strictEqual(L.validateSize("Width", "-3"), "Width must be greater than 0 cm."));
t("empty rejected", () => assert.strictEqual(L.validateSize("Length", "  "), "Length must not be empty."));
t("not a number rejected", () => assert.strictEqual(L.validateSize("Roll width", "abc"), "Roll width must be a number."));
t("parseSizes stops at first bad field", () => {
  const r = L.parseSizes([["Length","10"],["Width","x"],["Height","5"]]);
  assert.deepStrictEqual(r, {ok:false, error:"Width must be a number."});
});
t("parseSizes ok", () => assert.deepStrictEqual(L.parseSizes([["Length","12.5"]]), {ok:true, values:{Length:12.5}}));
console.log(n + " tests passed");
const boxes=[{length:10,width:10,height:10},{length:30,width:20,height:15}];
const tot=L.totalPaper(boxes);
console.log("Demo:", boxes.map(b=>L.formatArea(L.paperForBox(b.length,b.width,b.height))).join(" + "), "=", L.formatArea(tot), "cm2 ->", L.rollsNeeded(tot,70,200), "roll(s) of 70x200");
