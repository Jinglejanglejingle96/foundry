# MCP quarantine spike, part 2: OpenClaw agent uses the boxed MCP server.
oc() { timeout 120 openclaw --profile foundry "$@" </dev/null; }
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
#oc mcp set currency '{"command":"openshell","args":["sandbox","exec","-n","mcp-box","--no-tty","--no-login-shell","--","python3","/sandbox/currency_server.py"]}' 2>&1 | tail -2
#echo "== probe"; oc mcp probe 2>&1 | grep -v "^\s*$" | tail -8
timeout 60 openclaw --profile foundry config set agents.entries.main.tools.sandbox.tools.alsoAllow '["currency__convert"]' --strict-json </dev/null 2>&1 | tail -1
LOG=~/foundry-spike/gateway.log
ANTHROPIC_API_KEY=$(tr -d ' \r\n' < /mnt/c/Users/User/.foundry/anthropic-key.txt) nohup openclaw --profile foundry gateway run --port 18889 > $LOG 2>&1 &
GW=$!
for i in $(seq 1 60); do grep -qiE "listening|ready" $LOG && break; sleep 1; done
echo "== agent turn"
timeout 300 openclaw --profile foundry agent --agent main --session-id mcp-spike-$RANDOM --json -m 'Use the currency converter tool to convert 20 GBP to EUR and to KRW. Reply with the tool results verbatim and the exact tool names you called.' </dev/null > ~/foundry-spike/m3.json 2>&1
python3 -c "
import json,os; raw=open(os.path.expanduser('~/foundry-spike/m3.json')).read()
try:
  d=json.loads(raw[raw.index('{'):]); r=d.get('result',d); print('\n'.join(p.get('text','') for p in r.get('payloads',[])))
except Exception as e: print('raw', raw[-1500:])"
echo "== gateway mcp lines"; grep -iE "mcp|currency" $LOG | tail -6 | cut -c1-220
kill $GW; sleep 2
sleep 8; echo "== audit"; openshell logs mcp-box --since 10m 2>&1 | grep -E "DENIED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-170 | sort -u | tail -4
