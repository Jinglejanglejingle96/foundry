#!/usr/bin/env python3
"""Foundry conductor: runs the four OpenClaw agents in a fixed order on one project.

Usage (inside WSL):  python3 conductor.py [--plain-names] <project-name> "<brief>"
(--plain-names, or FOUNDRY_NAMES=plain: ordinary names like "Maya" instead of "Marigold the Unflappable")

Order: Lead plans -> Programmer builds -> Tester tests -> Critic reviews -> (one fix round if needed).
Every agent turn goes through the Foundry OpenClaw gateway; every tool call the agents make runs
inside an OpenShell sandbox. The conductor only moves files between agent workspaces and logs.
"""
import json, os, random, shutil, subprocess, sys, time, uuid
from pathlib import Path

REPO = Path(__file__).resolve().parent
WS = Path.home() / ".openclaw-foundry" / "ws"
KEYFILE = Path("/mnt/c/Users/User/.foundry/anthropic-key.txt")
OC = ["openclaw", "--profile", "foundry"]
ROLES = {  # role: (title, emoji, what it may hand back to the project)
    "lead": ("Lead", "🧭", []),
    "programmer": ("Programmer", "🛠️", ["app"]),
    "tester": ("Tester", "🔬", ["tests"]),
    "critic": ("Critic", "🗡️", []),
}
SHARED = ["BRIEF.md", "REQUIREMENTS.md", "app", "tests"]


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%S")


class Run:
    def __init__(self, project, brief, plain=False):
        self.dir = REPO / "projects" / project
        self.dir.mkdir(parents=True, exist_ok=True)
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
        for name in SHARED:
            dst = ws / name
            shutil.rmtree(dst, ignore_errors=True) if dst.is_dir() else dst.unlink(missing_ok=True)
            src = self.dir / name
            if src.is_dir():
                shutil.copytree(src, dst)
            elif src.exists():
                shutil.copy(src, dst)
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
    env = dict(os.environ, ANTHROPIC_API_KEY=KEYFILE.read_text().strip())
    log = open(Path.home() / "foundry-spike" / "gateway.log", "w")
    gw = subprocess.Popen(OC + ["gateway", "run", "--port", "18889"], env=env, stdout=log,
                          stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
    for _ in range(90):
        time.sleep(1)
        if "listening" in open(log.name).read().lower() or "ready" in open(log.name).read().lower():
            break
    return gw


def main():
    args = sys.argv[1:]
    plain = os.environ.get("FOUNDRY_NAMES") == "plain" or "--plain-names" in args
    args = [a for a in args if a != "--plain-names"]
    project, brief = args[0], (args[1] if len(args) > 1 else "")
    run = Run(project, brief, plain)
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


if __name__ == "__main__":
    main()
