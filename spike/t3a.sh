#!/bin/bash
# Step-by-step profile import (each command time-limited, no stdin).
cd ~/foundry-spike
for i in $(seq 1 30); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
grep -E "^(id|binaries)" claude-code.yaml
echo "== lint";   timeout 20 openshell profile lint --from claude-code.yaml </dev/null 2>&1 | tail -4
echo "== import"; timeout 20 openshell profile import --from claude-code.yaml </dev/null 2>&1 | tail -4; echo "rc=${PIPESTATUS[0]}"
echo "== list";   timeout 20 openshell profile list </dev/null 2>&1 | tail -4
