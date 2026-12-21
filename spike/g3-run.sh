#!/bin/bash
# Start the isolated OpenClaw gateway (key from file, env only), run one agent turn, show the OpenShell evidence, stop.
for i in $(seq 1 30); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
LOG=~/foundry-spike/gateway.log
ANTHROPIC_API_KEY=$(tr -d ' \r\n' < /mnt/c/Users/User/.foundry/anthropic-key.txt) \
  nohup openclaw --profile foundry gateway run --port 18889 > $LOG 2>&1 &
GW=$!
for i in $(seq 1 60); do grep -qiE "listening|ready" $LOG && break; sleep 1; done
tail -3 $LOG | cut -c1-200
echo "== agent turn"
timeout 400 openclaw --profile foundry agent --agent main --session-id spike-g3 --json -m 'Use your exec tool for each step and report each output verbatim:
1) run: whoami; pwd; uname -n
2) create hello.py that prints "hello from the sandbox", then run: python3 hello.py
3) run: curl -s -m 8 -o /dev/null -w "%{http_code}" https://example.com || echo BLOCKED
4) run: cat /etc/shadow || echo DENIED' </dev/null > ~/foundry-spike/g3.json 2>&1
python3 - <<'EOF'
import json,os,re
raw=open(os.path.expanduser('~/foundry-spike/g3.json')).read()
try:
    d=json.loads(raw[raw.index('{'):])
    txt=json.dumps(d)
    m=[p.get('text','') for p in d.get('result',d).get('payloads',[])] if isinstance(d,dict) else []
    print('\n'.join(m) if m else txt[:2500])
except Exception as e:
    print('raw:', raw[-2500:])
EOF
echo "== openshell sandboxes"
openshell sandbox list 2>&1 | tail -4
SB=$(openshell sandbox list 2>/dev/null | awk 'NR>1{print $1}' | grep -v '^spike' | head -1)
sleep 12
echo "== audit log ($SB)"
openshell logs "$SB" --since 10m 2>&1 | grep -E "DENIED|ALLOWED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-170 | sort -u | tail -8
echo "== gateway errors"; grep -iE "error|fail" $LOG | tail -5 | cut -c1-250
kill $GW; sleep 2
