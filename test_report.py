"""Check the OpenShell line of a run summary. Run: python3 -m unittest test_report"""
import json, tempfile, unittest
from pathlib import Path

from report import summary


def run_dir(tmp, audit=None):
    p = Path(tmp) / "demo"
    p.mkdir()
    (p / "runs.jsonl").write_text(json.dumps({"event": "start", "brief": "x"}) + "\n", encoding="utf-8")
    if audit is not None:
        (p / "audit.log").write_text(audit, encoding="utf-8")
    return p


class OpenShellLine(unittest.TestCase):
    def test_no_log_is_unknown_not_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(summary(run_dir(tmp))["openshell"], "Sandbox log unavailable")

    def test_log_is_counted(self):
        log = "oc-1 NET:OPEN DENIED a\noc-1 FS ALLOWED b\noc-1 FS ALLOWED c\nmcp-box NET DENIED other sandbox\n"
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(summary(run_dir(tmp, log))["openshell"], "1 denied, 2 allowed recorded")


if __name__ == "__main__":
    unittest.main()
