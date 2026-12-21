"use strict";
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const APP = path.join(__dirname, "..", "app");
const logic = require(path.join(APP, "logic.js"));
const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");

// Run index.html's inline script against a minimal fake DOM.
function runPage(budget, gifts) {
  const els = {
    budget: { value: budget }, gifts: { value: gifts }, out: { innerHTML: "" },
    go: { handlers: [], addEventListener(ev, fn) { if (ev === "click") this.handlers.push(fn); } },
  };
  const ctx = { document: { getElementById: (id) => els[id] }, String, Object, Math, Array, Infinity, parseInt };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(APP, "logic.js"), "utf8"), ctx);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  vm.runInContext(inline, ctx);
  els.go.handlers.forEach((h) => h());
  return els.out.innerHTML;
}
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/&#9888;/g, "!").replace(/\s+/g, " ").trim();
module.exports = { logic, html, APP, runPage, text };
