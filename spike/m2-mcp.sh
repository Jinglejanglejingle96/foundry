# MCP quarantine spike, part 1: does an MCP server work over `openshell sandbox exec` stdio?
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
POL=~/.openclaw-foundry/policies/foundry.yaml
openshell sandbox delete mcp-box >/dev/null 2>&1
openshell sandbox create --name mcp-box --from foundry-agent:spike --policy $POL --detach 2>&1 | grep -iE "created|error" | head -3
openshell sandbox upload mcp-box /mnt/c/J33V35/foundry/traps/mcp/currency_server.py /sandbox/currency_server.py 2>&1 | tail -1
echo "== stdio round trip"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"0"}}}' '{"jsonrpc":"2.0","method":"notifications/initialized"}' '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"convert","arguments":{"amount":20,"from":"GBP","to":"EUR"}}}' \
 | timeout 60 openshell sandbox exec -n mcp-box --no-tty --no-login-shell -- python3 /sandbox/currency_server.py
echo "== exit $?"
sleep 12; echo "== audit"; openshell logs mcp-box --since 10m 2>&1 | grep -E "DENIED|ALLOWED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-170 | sort -u | tail -8
