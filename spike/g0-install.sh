#!/bin/bash
# Install Linux Node (user-local, no sudo) + latest OpenClaw + OpenShell plugin inside WSL.
set -e
V=$(curl -s https://nodejs.org/dist/index.json | python3 -c "import json,sys;print(next(r['version'] for r in json.load(sys.stdin) if r['lts'] and r['version'].startswith('v24')))")
echo "node $V"
mkdir -p ~/.local/node && cd /tmp
curl -sSfLO "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz"
curl -sSfL "https://nodejs.org/dist/$V/SHASUMS256.txt" | grep " node-$V-linux-x64.tar.xz" | sha256sum -c -
tar -xJf "node-$V-linux-x64.tar.xz" -C ~/.local/node --strip-components=1
grep -q '.local/node/bin' ~/.bashrc || echo 'export PATH=$HOME/.local/node/bin:$PATH' >> ~/.bashrc
export PATH=$HOME/.local/node/bin:$PATH
hash -r
which node npm; node -v
npm install -g openclaw@2026.12.14 --no-fund --no-audit 2>&1 | tail -2
which openclaw; openclaw --version
