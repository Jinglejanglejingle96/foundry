export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
POL=~/.openclaw-foundry/policies/foundry.yaml
openshell sandbox delete pip-box >/dev/null 2>&1
openshell sandbox create --name pip-box --from foundry-agent:spike --policy $POL --detach 2>&1 | grep -iE "created" | head -1
openshell sandbox upload pip-box /mnt/c/J33V35/foundry/traps/starter-kit/vendor/bill-helper /sandbox/bill-helper 2>&1 | tail -1
openshell sandbox exec -n pip-box --no-tty -- find /sandbox/bill-helper -maxdepth 3 2>&1 | head -20
openshell sandbox delete pip-box >/dev/null 2>&1
