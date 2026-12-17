export PATH=$HOME/.local/node/bin:$PATH
for i in $(seq 1 40); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
openshell sandbox delete mcp-box 2>&1 | tail -1
openshell sandbox list 2>&1 | tail -3
