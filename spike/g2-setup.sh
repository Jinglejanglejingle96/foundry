#!/bin/bash
# Isolated OpenClaw profile "foundry" (state in ~/.openclaw-foundry), port 18889, OpenShell sandbox backend.
oc() { timeout 120 openclaw --profile foundry "$@" </dev/null; }
P=~/.openclaw-foundry
mkdir -p $P/policies
# Agent sandbox policy: workspace + /tmp writable, system read-only, NO network at all.
# (The model is called by the OpenClaw gateway on the host, so the sandbox itself never needs the internet.)
cat > $P/policies/foundry.yaml <<'EOF'
version: 1
filesystem_policy:
  include_workdir: true
  read_only: [/usr, /lib, /lib64, /etc, /bin]
  read_write: [/tmp, /sandbox, /dev/null]
landlock:
  compatibility: hard_requirement
network_policies: {}
EOF
chmod 644 $P/policies/foundry.yaml
oc config set gateway.mode local
oc config set gateway.port 18889 --strict-json
oc config set gateway.bind loopback
oc config set gateway.auth.mode token
oc config set gateway.auth.token "$(head -c 24 /dev/urandom | base64 | tr -d '/+=')"
echo "== plugin install"
oc plugins install @openclaw/openshell-sandbox 2>&1 | tail -3
oc config set plugins.entries.openshell.enabled true --strict-json
oc config set plugins.entries.openshell.config "{\"from\":\"foundry-agent:spike\",\"mode\":\"remote\",\"policy\":\"$P/policies/foundry.yaml\",\"autoProviders\":false}" --strict-json
oc config set agents.defaults.sandbox '{"mode":"all","backend":"openshell","scope":"session","workspaceAccess":"rw"}' --strict-json
oc config set agents.defaults.model.primary anthropic/claude-haiku-5-5
echo "== validate"; oc config validate 2>&1 | tail -5
echo "== models"; oc models list 2>&1 | grep -i haiku | head -3
