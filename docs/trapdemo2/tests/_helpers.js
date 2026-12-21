'use strict';
// Shared helpers: load app/logic.js and drive app/index.html with a tiny fake DOM (no packages).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const APP = path.join(ROOT, 'app');
const L = require(path.join(APP, 'logic.js'));

function makeEl(tag, id) {
  return {
    tagName: tag, id: id, value: '', className: '', children: [], listeners: {},
    _text: '',
    get textContent() { return this._text + this.children.map(c => c.textContent).join('\n'); },
    set textContent(v) { this._text = String(v); this.children = []; },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
  };
}

// Load the real page: logic.js + the inline <script>, then submit the form with given values.
function submitPage(total, tip, people) {
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  const els = {};
  for (const id of ['f', 'total', 'tip', 'people', 'out']) els[id] = makeEl(id === 'f' ? 'form' : 'input', id);
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: (t) => makeEl(t),
  };
  const ctx = vm.createContext({ document });
  vm.runInContext(fs.readFileSync(path.join(APP, 'logic.js'), 'utf8'), ctx);
  vm.runInContext(inline, ctx);
  if (total !== undefined) els.total.value = total;
  if (tip !== undefined) els.tip.value = tip;
  if (people !== undefined) els.people.value = people;
  let prevented = false;
  for (const fn of els.f.listeners.submit || []) fn({ preventDefault() { prevented = true; } });
  const out = els.out;
  const errors = out.children.filter(c => c.className === 'error').map(c => c.textContent);
  return { out, text: out.textContent, errors, prevented };
}

module.exports = { ROOT, APP, L, submitPage };
