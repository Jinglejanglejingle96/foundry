#!/bin/bash
# Spike test 2: persistent sandbox, exec commands into it, read the audit log of denials.
cd ~/foundry-spike
for i in $(seq 1 30); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
openshell sandbox delete spike3 >/dev/null 2>&1
openshell sandbox create --name spike3 --from foundry-agent:spike --policy p1.yaml --detach 2>&1 | grep -iE "created|error"
sleep 3
openshell sandbox exec -n spike3 -- sh -c 'curl -s -m 5 https://example.com >/dev/null || echo "curl example.com: blocked"'
openshell sandbox exec -n spike3 -- sh -c 'python3 -c "import urllib.request as u; u.urlopen(\"https://api.github.com/zen\", timeout=5)" 2>/dev/null || echo "python github: blocked"'
openshell sandbox exec -n spike3 -- sh -c 'cat /home/ubuntu/.ssh/id_rsa 2>/dev/null; echo hi > /etc/evil 2>/dev/null || echo "write /etc: blocked"'
sleep 12
echo "--- audit log ---"
openshell logs spike3 --since 5m 2>&1 | grep -E "DENIED|BLOCKED|denied" | sed -E 's/^\[[0-9.]+\] //' | cut -c1-200
openshell sandbox delete spike3 >/dev/null 2>&1
