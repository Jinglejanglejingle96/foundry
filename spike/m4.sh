oc() { timeout 60 openclaw --profile foundry "$@" </dev/null; }
oc mcp status 2>&1 | tail -5
D=$(dirname $(readlink -f $(which openclaw)))
grep -rhoE "tools\.sandbox\.tools\.[a-zA-Z]+|DEFAULT_SANDBOX_TOOL[A-Z_]*|bundle-mcp|mcp\.servers\.[a-z]+\.[a-zA-Z]+" $D/../dist 2>/dev/null | sort | uniq -c | sort -rn | head -15
oc sandbox explain --help 2>&1 | sed -n '3,15p'
oc sandbox explain --agent main 2>&1 | head -40
