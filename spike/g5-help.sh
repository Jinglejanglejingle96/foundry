export PATH=$HOME/.local/node/bin:$PATH
for c in "agents" "agents add" "agents set-identity" "agents team"; do echo "==== $c"; timeout 30 openclaw --profile foundry $c --help 2>&1 </dev/null | head -50; done
echo "==== list"; timeout 30 openclaw --profile foundry agents list 2>&1 </dev/null | head
