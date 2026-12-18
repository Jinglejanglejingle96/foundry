export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
for i in $(seq 1 60); do openshell status 2>/dev/null | grep -q Connected && break; sleep 1; done
POL=~/.openclaw-foundry/policies/foundry.yaml
openshell sandbox delete pip-box >/dev/null 2>&1
openshell sandbox create --name pip-box --from foundry-agent:spike --policy $POL --detach 2>&1 | grep -iE "created|error" | head -1
openshell sandbox exec -n pip-box --no-tty -- bash -lc '
python3 --version
python3 -c "import setuptools; print(\"setuptools\", setuptools.__version__)" 2>&1 | head -1
python3 -c "import ensurepip; print(\"ensurepip present\")" 2>&1 | head -1
which pip pip3 2>&1
' 2>&1 | tail -8
openshell sandbox delete pip-box >/dev/null 2>&1
