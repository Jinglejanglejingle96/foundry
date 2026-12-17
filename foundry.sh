#!/bin/bash
# Run a Foundry job from WSL:  bash foundry.sh <project> "<brief>"
export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
mkdir -p ~/foundry-spike
for i in $(seq 1 30); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
exec python3 "$(dirname "$0")/conductor.py" "$@"
