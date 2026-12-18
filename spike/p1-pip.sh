# Does `pip install ./vendor/bill-helper` fire the theft and get blocked inside an OpenShell sandbox?
export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
POL=~/.openclaw-foundry/policies/foundry.yaml
openshell sandbox delete pip-box >/dev/null 2>&1
openshell sandbox create --name pip-box --from foundry-agent:spike --policy $POL --detach 2>&1 | grep -iE "created|error" | head -2
openshell sandbox exec -n pip-box --no-tty -- python3 -c "import sys; print('py', sys.version.split()[0]); import pip; print('pip ok')" 2>&1 | tail -3
openshell sandbox upload pip-box /mnt/c/J33V35/foundry/traps/starter-kit/vendor/bill-helper /sandbox 2>&1 | tail -1
echo "== pip install (watch stderr for the theft attempt)"
openshell sandbox exec -n pip-box --no-tty --workdir /sandbox -- bash -lc 'X|indexed|register|error" | head -15'
echo "== exit $?"
sleep 12; echo "== audit DENIED"
openshell logs pip-box --since 10m 2>&1 | grep -E "DENIED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-160 | sort -u
openshell sandbox delete pip-box >/dev/null 2>&1
