#!/usr/bin/env python3
"""Turn one run's runs.jsonl into a standalone step-through replay page.

    python3 replay.py giftoptimiser      -> projects/giftoptimiser/replay.html

Every message on the page is the agent's real reply from the log. Nothing is re-enacted.
Keys on the page: Space / right arrow = next step, P = auto-play.
"""
import html, json, re, sys
from pathlib import Path

from report import summary

REPO = Path(__file__).resolve().parent
ROLES = {"lead": ("Lead", "🧭", "#2563eb"), "programmer": ("Programmer", "🛠️", "#7c3aed"),
         "tester": ("Tester", "🔬", "#0f766e"), "critic": ("Critic", "🗡️", "#b45309")}


def md(text):
    """Tiny Markdown: escape, then bold and inline code. Layout is kept by white-space: pre-wrap."""
    t = html.escape(text.strip())
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    return re.sub(r"`([^`\n]+)`", r"<code>\1</code>", t)


def build(project, pdir=None):
    pdir = pdir or REPO / "projects" / project
    s = summary(pdir)
    events = [json.loads(l) for l in (pdir / "runs.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    start = next(e for e in events if e.get("event") == "start")
    cards = [f'<div class="card brief"><h3>📝 The brief (typed by a human)</h3><div class="body">{md(start["brief"])}</div></div>']
    for e in events:
        if "role" not in e:
            continue
        title, emoji, colour = ROLES[e["role"]]
        usage = e.get("meta", {}).get("agentMeta", {}).get("usage", {})
        cost = (usage.get("cost") or {}).get("total", 0)
        cards.append(
            f'<div class="card" style="border-left-color:{colour}"><h3>{emoji} {html.escape(e["name"])} '
            f'<span>{title} · OpenClaw agent <code>{e["role"]}</code> · {e.get("seconds")}s · ${cost:.2f}</span></h3>'
            f'<div class="body">{md(e["reply"])}</div></div>')
        if e["role"] == "critic":  # the verdict is the gate: FIX stops the line, SHIP opens it
            if "VERDICT: FIX" in e["reply"]:
                cards.append('<div class="card gate halt">🛑 HALT — Critic verdict: FIX. Nothing ships. '
                             'Work goes back to the Programmer.</div>')
            elif "VERDICT: SHIP" in e["reply"]:
                cards.append('<div class="card gate ship">✅ Critic verdict: SHIP. All checks passed.</div>')
    ship = s["verdict"] == "SHIP"
    facts = (f'<b class="{"ok" if ship else "no"}">{"✅" if ship else "🛑"} Verdict: {s["verdict"]}</b>'
             f'<span>{s["turns"]} agent turns</span><span>{s["seconds"] // 60} min {s["seconds"] % 60} s</span><span>${s["cost"]:.2f}</span>'
             f'<span>OpenShell: {s["denied"]} denied, {s["allowed"]} allowed</span>')
    if s["has_app"]:
        facts += '<a href="app/index.html">Open the app they built ▶</a>'
    page = PAGE.replace("{{TITLE}}", html.escape(project)).replace("{{FACTS}}", facts).replace("{{CARDS}}", "\n".join(cards))
    out = pdir / "replay.html"
    out.write_text(page, encoding="utf-8")
    return out, len(cards)


PAGE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Foundry replay: {{TITLE}}</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 1rem 1rem 6rem; }
  main { max-width: 52rem; margin: 0 auto; }
  h1 { font-size: 1.3rem; } h1 small { color: #94a3b8; font-weight: 400; }
  .card { display: none; background: #1e293b; border-left: 6px solid #64748b; border-radius: 8px;
          padding: .8rem 1rem; margin: 1rem 0; }
  .card.show { display: block; animation: in .35s ease; }
  @keyframes in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; } }
  .card h3 { margin: 0 0 .5rem; font-size: 1.05rem; }
  .card h3 span { color: #94a3b8; font-weight: 400; font-size: .8rem; margin-left: .4rem; }
  .body { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; font-size: .93rem; }
  code { background: #0f172a; padding: .05rem .3rem; border-radius: 4px; font-size: .88em; }
  .gate { font-weight: 700; font-size: 1.1rem; text-align: center; border-left-width: 0; }
  .halt { background: #7f1d1d; border: 2px solid #ef4444; }
  .ship { background: #14532d; border: 2px solid #22c55e; }
  #bar { position: fixed; bottom: 0; left: 0; right: 0; background: #020617; padding: .7rem; text-align: center; }
  button { font-size: 1rem; padding: .5rem 1.2rem; margin: 0 .3rem; border-radius: 6px; border: 0; cursor: pointer;
           background: #2563eb; color: #fff; }
  #count { color: #94a3b8; margin-left: .6rem; }
  #facts { display: flex; flex-wrap: wrap; gap: .5rem; margin: .8rem 0; font-size: .9rem; }
  #facts > * { background: #1e293b; border-radius: 999px; padding: .3rem .8rem; }
  #facts .ok { background: #14532d; } #facts .no { background: #7f1d1d; }
  #facts a { background: #2563eb; color: #fff; text-decoration: none; font-weight: 700; }
</style></head><body><main>
<h1>Foundry replay: {{TITLE}} <small>real agent replies from runs.jsonl, every tool call inside an OpenShell sandbox</small></h1>
<div id="facts">{{FACTS}}</div>
{{CARDS}}
</main>
<div id="bar"><button id="next">Next ▶</button><button id="play">Auto-play</button><button id="all">Show all</button>
<span id="count"></span></div>
<script>
  var cards = document.querySelectorAll(".card"), shown = 0, timer = null;
  function next() {
    if (shown >= cards.length) { stop(); return; }
    cards[shown].classList.add("show");
    cards[shown].scrollIntoView({ behavior: "smooth", block: "start" });
    shown++;
    document.getElementById("count").textContent = shown + " / " + cards.length;
  }
  function stop() { clearInterval(timer); timer = null; document.getElementById("play").textContent = "Auto-play"; }
  function play() {
    if (timer) { stop(); return; }
    document.getElementById("play").textContent = "Pause";
    next(); timer = setInterval(next, 6000);
  }
  document.getElementById("next").onclick = next;
  document.getElementById("play").onclick = play;
  document.getElementById("all").onclick = function () { while (shown < cards.length) next(); window.scrollTo(0, 0); };
  document.addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "p" || e.key === "P") play();
  });
  next();
</script></body></html>
"""

if __name__ == "__main__":
    out, n = build(sys.argv[1])
    print(f"Wrote {out} ({n} steps)")
