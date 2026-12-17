export PATH=$HOME/.local/node/bin:$PATH
echo "== oc mcp"; timeout 30 openclaw --profile foundry mcp --help 2>&1 </dev/null | sed -n '5,40p'
echo "== oc mcp add"; timeout 30 openclaw --profile foundry mcp add --help 2>&1 </dev/null | sed -n '5,40p'
echo "== os sandbox"; openshell sandbox --help 2>&1 | head -40
echo "== os exec"; openshell sandbox exec --help 2>&1 | head -40
echo "== os connect"; openshell sandbox connect --help 2>&1 | head -30
