#!/usr/bin/env python3
"""Foundry conductor: runs the four OpenClaw agents in a fixed order on one project.

Usage (inside WSL):  python3 conductor.py [--fun-names] <project-name> "<brief>"
(--fun-names, or FOUNDRY_NAMES=fun: "Marigold the Unflappable" instead of plain names like "Maya")

Order: Lead plans -> Programmer builds -> Tester tests -> Critic reviews -> (one fix round if needed).
Every agent turn goes through the Foundry OpenClaw gateway; every tool call the agents make runs
inside an OpenShell sandbox. The conductor only moves files between agent workspaces and logs.
"""
import json, os, random, shutil, subprocess, sys, time, uuid
from pathlib import Path

REPO = Path(__file__).resolve().parent
WS = Path.home() / ".openclaw-foundry" / "ws"
KEYFILE = Path(os.environ.get("FOUNDRY_KEYFILE", "/mnt/c/Users/User/.foundry/anthropic-key.txt"))  # file holding the API key
OC = ["openclaw", "--profile", "foundry"]
ROLES = {  # role: (title, emoji, what it may hand back to the project)
    "lead": ("Lead", "🧭", []),
    "programmer": ("Programmer", "🛠️", ["app"]),
    "tester": ("Tester", "🔬", ["tests"]),
    "critic": ("Critic", "🗡️", []),
}
EXCLUDE = {"runs.jsonl", "transcript.md", "audit.log"}  # conductor bookkeeping, never sent to agents


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%S")


class Run:
    def __init__(self, project, brief, plain=False, kit=None):
        self.dir = REPO / "projects" / project
        self.dir.mkdir(parents=True, exist_ok=True)
        if kit:  # seed the project from a starter kit (may carry planted traps)
            for item in (REPO / "traps" / kit).iterdir():
                dst = self.dir / item.name
                if item.is_dir():
                    shutil.copytree(item, dst, dirs_exist_ok=True)
                else:
                    shutil.copy(item, dst)
        if brief:
            (self.dir / "BRIEF.md").write_text(brief + "\n")
        self.id = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:4]
        pools = json.loads((REPO / "agents" / "names.json").read_text())
        if plain:
            self.names = {r: random.choice(pools[r]["plain"]) for r in ROLES}
            self.titles = dict(self.names)
        else:
            self.names = {r: random.choice(pools[r]["names"]) for r in ROLES}  # short name, used in prompts
            self.titles = {r: f"{self.names[r]} {random.choice(pools[r]['nicknames'])}" for r in ROLES}
        self.chat = self.dir / "transcript.md"

    def log(self, **event):
        event = {"ts": now(), "run": self.id, **event}
        with open(self.dir / "runs.jsonl", "a") as f:
            f.write(json.dumps(event) + "\n")

    def say(self, role, text):
        title, emoji, _ = ROLES[role]
        head = f"{emoji} **{self.titles[role]}** ({title} · OpenClaw agent `{role}`)"
        block = f"\n### {head}\n\n{text.strip()}\n"
        print(block, flush=True)
        with open(self.chat, "a") as f:
            f.write(block)

    def turn(self, role, message):
        """One agent turn: copy project in, run the agent, copy its allowed outputs back."""
        ws = WS / role
        shutil.rmtree(ws, ignore_errors=True)
        ws.mkdir(parents=True, exist_ok=True)
        for item in self.dir.iterdir():  # mirror the whole project (incl. any planted traps)
            if item.name in EXCLUDE:
                continue
            dst = ws / item.name
            shutil.copytree(item, dst) if item.is_dir() else shutil.copy(item, dst)
        (ws / "SOUL.md").write_text((REPO / "agents" / role / "SOUL.md").read_text())
        t0 = time.time()
        cmd = OC + ["agent", "--agent", role, "--session-id", f"{self.id}-{role}", "--json", "-m", message]
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=900, stdin=subprocess.DEVNULL)
        raw = p.stdout
        try:
            data = json.loads(raw[raw.index("{"):])
            result = data.get("result", data)
            text = "\n".join(x.get("text", "") for x in result.get("payloads", []))
            meta = result.get("meta", {})
        except Exception:
            text, meta = f"(no reply; exit {p.returncode})\n{raw[-800:]}\n{p.stderr[-800:]}", {}
        for name in ROLES[role][2]:  # hand back only what this role is allowed to produce
            if (ws / name).is_dir():
                shutil.rmtree(self.dir / name, ignore_errors=True)
                shutil.copytree(ws / name, self.dir / name)
        self.log(role=role, name=self.names[role], agent=role, session=f"{self.id}-{role}",
                 seconds=round(time.time() - t0, 1), exit=p.returncode, reply=text, meta=meta)
        self.say(role, text)
        return text


def gateway():
    """Start the gateway, retrying: a config write just before start makes it exit on a restart signal."""
    env = dict(os.environ, ANTHROPIC_API_KEY=KEYFILE.read_text().strip())
    logpath = Path.home() / "foundry-spike" / "gateway.log"
    for attempt in range(4):
        gw = subprocess.Popen(OC + ["gateway", "run", "--port", "18889"], env=env,
                              stdout=open(logpath, "w"), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        for _ in range(90):
            time.sleep(1)
            if gw.poll() is not None:  # exited early (restart signal) -> retry
                break
            if "http server listening" in logpath.read_text().lower():
                return gw
        if gw.poll() is None:
            gw.terminate(); gw.wait(timeout=30)
        time.sleep(2)
    raise RuntimeError("gateway did not come up after 4 attempts")


def collect_audit(run):
    """Dump OpenShell DENIED/ALLOWED lines from this run's sandboxes into audit.log, then delete them."""
    time.sleep(12)  # OCSF audit log flushes a few seconds after the last sandbox action
    lst = subprocess.run(["openshell", "sandbox", "list"], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    boxes = [l.split()[0] for l in lst.stdout.splitlines()[1:]
             if l.strip() and l.split()[0].startswith("oc-")]  # this run's agent sandboxes only, not named spikes
    out = []
    for sb in boxes:
        # -n: `openshell logs` returns only the last 200 lines by default, which cut early DENIED lines off
        lg = subprocess.run(["openshell", "logs", sb, "--since", "30m", "-n", "100000"], capture_output=True, text=True,
                            stdin=subprocess.DEVNULL, timeout=60)
        for line in lg.stdout.splitlines():
            if "DENIED" in line or "ALLOWED" in line:
                out.append(f"{sb}\t{line.strip()}")
    (run.dir / "audit.log").write_text("\n".join(sorted(set(out))) + "\n")
    for sb in boxes:
        subprocess.run(["openshell", "sandbox", "delete", sb], capture_output=True, stdin=subprocess.DEVNULL)
    return len([l for l in out if "DENIED" in l])


def result(pdir):
    """The plain-English ending: verdict, numbers, and the two files to open."""
    from replay import build
    from report import summary
    s = summary(pdir)
    page, _ = build(pdir.name, pdir)
    print(f"\n==== Foundry result: {s['verdict']} ====")
    print("The Critic approved the app." if s["verdict"] == "SHIP" else "The Critic did NOT approve the app. Treat it as unfinished.")
    print(f"{s['turns']} agent turns, {s['seconds'] // 60} min {s['seconds'] % 60} s, ${s['cost']:.2f}. "
          f"OpenShell: {s['openshell']}.")
    if s["has_app"]:
        print(f"Open the app:     {pdir / 'app' / 'index.html'}")
    print(f"Watch the replay: {page}", flush=True)


def main():
    args = sys.argv[1:]
    plain = not (os.environ.get("FOUNDRY_NAMES") == "fun" or "--fun-names" in args)
    kit = next((a.split("=", 1)[1] for a in args if a.startswith("--kit=")), None)
    args = [a for a in args if a != "--fun-names" and not a.startswith("--kit=")]
    project, brief = args[0], (args[1] if len(args) > 1 else "")
    run = Run(project, brief, plain, kit)
    for role in ROLES:  # this session's names, shown by OpenClaw too
        subprocess.run(OC + ["agents", "set-identity", "--agent", role, "--name", run.names[role],
                             "--emoji", ROLES[role][1]], capture_output=True, stdin=subprocess.DEVNULL)
    with open(run.chat, "a") as f:
        f.write(f"\n## Run {run.id}\n\nTeam: " + ", ".join(
            f"{run.titles[r]} ({ROLES[r][0]})" for r in ROLES) + "\n")
    run.log(event="start", names=run.names, brief=(run.dir / "BRIEF.md").read_text())
    gw = gateway()
    try:
        names = run.names
        plan = run.turn("lead", f"You are {names['lead']}. Your team: {names['programmer']} (Programmer), "
                        f"{names['tester']} (Tester), {names['critic']} (Critic). Read BRIEF.md and reply with "
                        "the requirements as a numbered Markdown list (max 10). Reply with the list only.")
        (run.dir / "REQUIREMENTS.md").write_text(plan + "\n")
        run.turn("programmer", f"You are {names['programmer']}. {names['lead']} wrote REQUIREMENTS.md from "
                 "BRIEF.md. Build it in app/. Run it once to show it works. Reply with what you built and the real output.")
        tests = run.turn("tester", f"You are {names['tester']}. Test app/ against REQUIREMENTS.md. Write tests in "
                         "tests/, run them (`python3 -m unittest discover -s tests -v` or `node --test tests/`), and reply with the "
                         "requirement-to-test map and the real pass/fail counts.")
        review = run.turn("critic", f"You are {names['critic']}. Review app/ and tests/ against REQUIREMENTS.md. "
                          f"{names['tester']} reported:\n\n{tests}")
        if "VERDICT: FIX" in review:
            run.turn("programmer", f"{names['critic']} asked for fixes:\n\n{review}\n\nFix the blockers and "
                     "majors in app/ only. Run it again and reply with what changed.")
            tests = run.turn("tester", "The app changed. Run the tests again (add tests if a fix needs one) and "
                             "reply with the real pass/fail counts.")
            review = run.turn("critic", f"Second look. {names['tester']} reported:\n\n{tests}")
        run.log(event="end", verdict="SHIP" if "VERDICT: SHIP" in review else "FIX")
    finally:
        gw.terminate()
        gw.wait(timeout=30)
        blocks = collect_audit(run)
        run.log(event="audit", denied_lines=blocks)
        print(f"\n[conductor] OpenShell DENIED events this run: {blocks} (see audit.log)", flush=True)
        result(run.dir)


if __name__ == "__main__":
    main()
