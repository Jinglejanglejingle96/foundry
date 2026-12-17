export PATH=$HOME/.local/node/bin:$PATH
timeout 30 openclaw --profile foundry agents team create --help 2>&1 </dev/null | head -40
D=$(dirname $(readlink -f $(which openclaw)))/..; ls $D/docs 2>/dev/null | head; grep -rl "agents team" $D/docs 2>/dev/null | head -5
grep -rliE "tools\.(allow|deny)|toolsAllow" $D/docs 2>/dev/null | head -5
