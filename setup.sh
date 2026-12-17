#!/bin/bash
# One-time setup of the Foundry team inside the isolated OpenClaw profile "foundry".
# Run with the Foundry gateway stopped. Safe to re-run.
set -u
export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
oc() { timeout 120 openclaw --profile foundry "$@" </dev/null; }
REPO=$(cd "$(dirname "$0")" && pwd)
WS=~/.openclaw-foundry/ws
MODEL=${FOUNDRY_MODEL:-anthropic/claude-opus-5-5}

# Mirror mode: each agent's workspace lives on this machine and is synced into its OpenShell sandbox.
P=~/.openclaw-foundry
oc config set plugins.entries.openshell.config "{\"from\":\"foundry-agent:spike\",\"mode\":\"mirror\",\"policy\":\"$P/policies/foundry.yaml\",\"autoProviders\":false}" --strict-json

declare -A TOOLS=(
  [lead]='{"allow":["read"]}'
  [programmer]='{"allow":["read","write","edit","apply_patch","exec","process"]}'
  [tester]='{"allow":["read","write","edit","exec","process"]}'
  [critic]='{"allow":["read"]}'
)
for role in lead programmer tester critic; do
  mkdir -p $WS/$role
  oc agents list | grep -q "^- $role\b" || oc agents add $role --non-interactive --workspace $WS/$role --model $MODEL | tail -1
  cp "$REPO/agents/$role/SOUL.md" $WS/$role/SOUL.md
  oc config set agents.entries.$role.model "$MODEL"
  oc config set agents.entries.$role.tools "${TOOLS[$role]}" --strict-json
done
echo "== validate"; oc config validate 2>&1 | tail -3
oc agents list | grep -E "^- |Model"
