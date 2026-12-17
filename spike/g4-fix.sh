sed -i 's#read_write: \[/tmp, /sandbox\]#read_write: [/tmp, /sandbox, /dev/null]#' ~/.openclaw-foundry/policies/foundry.yaml
grep read_write ~/.openclaw-foundry/policies/foundry.yaml
for i in $(seq 1 40); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
for s in $(timeout 20 openshell sandbox list </dev/null 2>/dev/null | awk 'NR>1{print $1}'); do timeout 30 openshell sandbox delete "$s" </dev/null >/dev/null 2>&1; done
timeout 20 openshell sandbox list </dev/null 2>&1 | tail -3
