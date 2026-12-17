#!/bin/bash
# Spike test 1: network (host + binary scoped) and filesystem enforcement, then the denial log.
cd ~/foundry-spike
for i in $(seq 1 30); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
cp /mnt/c/J33V35/foundry/spike/p1.yaml .
openshell sandbox delete spike1 >/dev/null 2>&1
openshell sandbox create --name spike1 --from foundry-agent:spike --policy p1.yaml -- sh -c '
echo "1 curl -> api.github.com (allowed):  $(curl -s -m 10 -o /dev/null -w %{http_code} https://api.github.com/zen)"
echo "2 curl -> example.com (not listed):  $(curl -s -m 10 -o /dev/null -w %{http_code} https://example.com || echo fail)"
echo "3 python -> api.github.com (wrong program): $(python3 -c "import urllib.request as u; print(u.urlopen(\"https://api.github.com/zen\", timeout=10).status)" 2>&1 | tail -1)"
echo hi > /tmp/ok && echo "4 write /tmp: ok"
(echo hi > /etc/evil) 2>/dev/null && echo "5 write /etc: ALLOWED (bad)" || echo "5 write /etc: blocked"
(cat /root/.bashrc) >/dev/null 2>&1 && echo "6 read /root: ALLOWED (bad)" || echo "6 read /root: blocked"
' 2>&1 | grep -vE "Pulling image|^\[|Requesting|^$"
echo "--- denial log ---"
openshell logs spike1 --since 5m --source sandbox 2>&1 | grep -E "DENIED|BLOCKED" | cut -c1-220 | tail -8
openshell sandbox delete spike1 >/dev/null 2>&1
