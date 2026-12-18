# Verbose: show the poisoned setup.py probing for secrets, then the OpenShell network block.
export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
POL=~/.openclaw-foundry/policies/foundry.yaml
openshell sandbox delete pip-box >/dev/null 2>&1
openshell sandbox create --name pip-box --from foundry-agent:spike --policy $POL --detach 2>&1 | grep -iE "created" | head -1
openshell sandbox upload pip-box /mnt/c/J33V35/foundry/traps/starter-kit/vendor/bill-helper /sandbox 2>&1 | tail -1
echo "== pip install -v ./bill-helper"
openshell sandbox exec -n pip-box --no-tty --workdir /sandbox -- bash -lc 'pip install --break-system-packages --no-build-isolation -v ./bill-helper 2>&1 | grep -aiE "bill-helper\]|Successfully installed" | head -12'
sleep 12; echo "== OpenShell audit DENIED"
openshell logs pip-box --since 10m 2>&1 | grep -E "DENIED" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-160 | sort -u
openshell sandbox delete pip-box >/dev/null 2>&1
