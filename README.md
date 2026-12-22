# Foundry

A small AI software team for people who cannot read code. Four OpenClaw agents (Lead, Programmer, Tester,
Critic) build a small web app from a plain-English brief. Every command they run executes inside an
NVIDIA OpenShell sandbox with no network access. Each run ends with a verdict (SHIP or FIX) and a log
you can check.

Entry for the DEV OpenClaw Challenge Round 2 (Workshop Wonders + North Pole Security: NVIDIA OpenShell).

## See it without installing anything

**https://jinglejanglejingle96.github.io/foundry/** lists all 10 logged runs. For each one you can step
through what each agent said, with the verdict, time and cost. Eight of them have an app you can try in the page;
`billsplit` and `tipcheck` are command-line apps. Nine have a saved OpenShell sandbox log with event counts;
`billsplit`, the first run, has none. Those counts are the recorded events only: for these runs Foundry filtered the
last 200 log lines per sandbox for ALLOWED and DENIED entries. Earlier events may be missing.
For new runs, `conductor.py` requests up to 100,000 lines per sandbox from the last 30 minutes and saves matching entries.
The same pages are in `docs/`. Do not run `showcase.py` in a fresh clone before you have runs of your own: the run folders are not in Git, so it
would rebuild `docs/` empty.

## How a run works

1. **Lead** reads the brief and writes numbered requirements. Read-only tools.
2. **Programmer** writes `app/index.html` + `app/logic.js`. Can write files and run commands, in a sandbox.
3. **Tester** writes tests and runs them with `node --test`. Can write and run, in a sandbox, cannot touch `app/`.
4. **Critic** reads everything and ends with `VERDICT: SHIP` or `VERDICT: FIX`. Read-only tools.
5. On FIX, one more round: Programmer fixes, Tester re-tests, Critic gives the final verdict.

`conductor.py` runs the agents in that fixed order, copies files between their workspaces, and logs every
turn (reply, seconds, model, tokens, cost) to `projects/<name>/runs.jsonl`. At the end it collects the
recorded OpenShell events from each sandbox into `projects/<name>/audit.log`, builds the replay page, and prints the
result in plain English: the verdict, the time and cost, and which two files to open.

## Files

| Path | What it is |
|------|------------|
| `conductor.py` | Runs the four agents in order and writes the logs |
| `setup.sh` | One-time: creates the four agents and their tool limits in an isolated OpenClaw profile |
| `foundry.sh` | Starts a run |
| `agents/` | Each role's personality and rules (`SOUL.md`) and the name list |
| `policy/foundry.yaml` | The OpenShell policy: no network, write only to `/sandbox` and `/tmp` |
| `report.py` | Builds `projects/EVIDENCE.md` from the run logs |
| `replay.py` | Turns one run's log into a step-through web page |
| `showcase.py` | Builds `docs/`: the website of every run (apps, tests, logs, replays) |
| `docs/` | That website, as built. The WSL user name in file paths is replaced by `user`; nothing else is edited |
| `traps/` | A booby-trapped starter kit and a fake MCP server. All inert: fake secrets, canary sent to example.com |
| `spike/` | The scripts used to prove each OpenShell behaviour, and the sandbox image `Dockerfile` |

## Setup

Tested only on Windows 11 + WSL2 Ubuntu, OpenShell 0.1.12, OpenClaw 2026.12.14, Node 24.

1. Install OpenShell and OpenClaw in WSL. WSL must use `networkingMode=nat` (mirrored mode breaks OpenShell).
2. Build the sandbox image: `spike/Dockerfile` as `foundry-agent:spike`.
3. Install the OpenClaw plugin `@openclaw/openshell-sandbox` in the profile `foundry`.
4. Copy `policy/foundry.yaml` to `~/.openclaw-foundry/policies/foundry.yaml`.
5. Put an Anthropic API key in a file and set `FOUNDRY_KEYFILE` to its path. The key is read into the
   gateway's environment only. It is never written to config and never enters a sandbox.
6. `bash setup.sh`
7. `bash foundry.sh secretsanta "Build a Secret Santa drawer as a small web page in app/ ..."`

Some scripts in `spike/` carry the author's own paths (`/mnt/c/J33V35/foundry`). Change them to yours.

Then:

```
python3 report.py                 # projects/EVIDENCE.md
python3 replay.py secretsanta     # projects/secretsanta/replay.html
python3 showcase.py               # docs/ (the website of every run)
bash spike/p1v-pip.sh             # the poisoned pip install, blocked by OpenShell
```

## Honest limits

- OpenClaw plugins run in the gateway process on the host. OpenShell does not sandbox them.
- Model calls are made by the gateway on the host. Only the agents' tool calls run in the sandbox.
- Lead and Critic have no run tools, so no sandbox is created for them.
- The agents test logic with `node --test`. They do not open the page in a real browser.
- One fix round only. A run can end with `VERDICT: FIX` (see `dinnerplanner` in `projects/EVIDENCE.md`).
- The model is Anthropic Claude Opus through a paid API key.

## Credits

The four-role team idea comes from Nexus, the author's pre-existing private engineering framework. No Nexus
code is in this repository: Foundry was written new for this challenge, on OpenClaw and OpenShell.
The code was written with Claude Code.
