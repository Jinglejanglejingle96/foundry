export PATH=$HOME/.local/node/bin:$PATH
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done; openshell status 2>&1 | head -3
openshell sandbox list 2>&1 | head
for s in $(openshell sandbox list 2>/dev/null | awk 'NR>1{print $1}' | head -6); do echo "== $s"; openshell logs "$s" --since 30m 2>&1 | grep -E "DENIED|ALLOWED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-150 | sort -u | head -5; done
grep -rl "sk-ant" ~/.openclaw-foundry/ws 2>/dev/null | head -3; echo "key-in-ws-check done"
