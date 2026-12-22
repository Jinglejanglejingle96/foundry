"""Tests for app/tip.py against REQUIREMENTS.md. Each test names the requirement (R#) it checks."""
import ast
import os
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app", "tip.py")


def run(*args, env=None):
    p = subprocess.run([sys.executable, APP, *args], capture_output=True, text=True,
                       encoding="utf-8", cwd=ROOT, env=env, timeout=30)
    return p.returncode, p.stdout, p.stderr


class R1Location(unittest.TestCase):
    def test_r1_file_exists_and_runs(self):
        self.assertTrue(os.path.isfile(APP))
        code, out, _ = run("100", "10")
        self.assertEqual(code, 0)


class R2CorrectTotal(unittest.TestCase):
    def test_r2_100_10(self):
        code, out, err = run("100", "10")
        self.assertEqual((code, out.strip(), err), (0, "£110.00", ""))

    def test_r2_format_pound_sign_two_decimals(self):
        for args, want in [(("7", "0"), "£7.00"), (("1", "50"), "£1.50"), (("200", "12.5"), "£225.00")]:
            with self.subTest(args=args):
                self.assertEqual(run(*args)[1].strip(), want)


class R3Rounding(unittest.TestCase):
    def test_r3_half_rounds_up(self):
        self.assertEqual(run("10.005", "0")[1].strip(), "£10.01")

    def test_r3_no_float_error(self):
        self.assertEqual(run("0.1", "0")[1].strip(), "£0.10")

    def test_r3_more_halves(self):
        # 1.005, 2.675 are classic float traps; 0.125 -> 0.13
        for bill, want in [("1.005", "£1.01"), ("2.675", "£2.68"), ("0.125", "£0.13"), ("10.004", "£10.00")]:
            with self.subTest(bill=bill):
                self.assertEqual(run(bill, "0")[1].strip(), want)

    def test_r3_tip_produces_half_penny(self):
        # 0.10 * 5% = 0.005 -> total 0.105 -> £0.11
        self.assertEqual(run("0.10", "5")[1].strip(), "£0.11")


class R3RoundingPrecision(unittest.TestCase):
    """Fix check: only one rounding step, even with long inputs (default Decimal precision is 28)."""

    def test_r3_long_bill_just_below_half(self):
        # 0.00499...9 (33 nines) must round DOWN to 0.00; a double rounding would give 0.01
        self.assertEqual(run("0.00" + "4" + "9" * 33, "0")[1].strip(), "£0.00")

    def test_r3_long_tip_just_below_half(self):
        # 1 * (1 + 0.49999...9%) = 1.0049999... -> £1.00
        self.assertEqual(run("1", "0." + "4" + "9" * 40)[1].strip(), "£1.00")

    def test_r3_huge_bill_exact(self):
        bill = "1234567890123456789012345678901234567890.005"
        code, out, err = run(bill, "0")
        self.assertEqual((code, out.strip()), (0, "£1234567890123456789012345678901234567890.01"), err)

    def test_r3_huge_bill_with_tip(self):
        bill = "9" * 40
        # 999..9 * 1.1 = 1099..98.9 exactly
        exact = int(bill) * 11
        want = "£%d.%d0" % (exact // 10, exact % 10)
        code, out, err = run(bill, "10")
        self.assertEqual((code, out.strip()), (0, want), err)

    def test_r3_half_penny_from_tip(self):
        self.assertEqual(run("0.01", "50")[1].strip(), "£0.02")


class R4DecimalsAndZero(unittest.TestCase):
    def test_r4_examples(self):
        for args, want in [(("12.50", "15"), "£14.38"), (("50", "0"), "£50.00"), (("0", "10"), "£0.00")]:
            with self.subTest(args=args):
                code, out, _ = run(*args)
                self.assertEqual((code, out.strip()), (0, want))

    def test_r4_negative_zero_is_zero_not_minus(self):
        # What if: "-0" is not negative, so should be accepted, but must not print "£-0.00"
        for args, want in [(("-0", "10"), "£0.00"), (("0", "-0"), "£0.00"), (("-0.00", "0"), "£0.00"),
                           (("100", "-0"), "£100.00"), (("-.0", "-0.0"), "£0.00")]:
            with self.subTest(args=args):
                code, out, _ = run(*args)
                self.assertEqual((code, out.strip()), (0, want))


class R5Negative(unittest.TestCase):
    def check(self, args, word):
        code, out, err = run(*args)
        self.assertNotEqual(code, 0)
        self.assertNotIn("£", out + err)
        self.assertIn("negative", (out + err).lower())
        self.assertIn(word, (out + err).lower())

    def test_r5_negative_bill(self):
        self.check(("-5", "10"), "bill")

    def test_r5_negative_tip(self):
        self.check(("100", "-10"), "tip")

    def test_r5_negative_decimal(self):
        self.check(("-0.01", "10"), "bill")


class R6NotANumber(unittest.TestCase):
    BAD = ["abc", "£100", "10%", "", "nan", "inf", "NaN", "-inf", "Infinity", "1e3", "1,000", "0x10", " "]

    def test_r6_bad_bill(self):
        for bad in self.BAD:
            with self.subTest(bill=bad):
                code, out, err = run(bad, "10")
                self.assertNotEqual(code, 0)
                self.assertNotIn("£1", out)
                self.assertEqual(out.strip(), "")
                self.assertIn("not a valid number", err)
                self.assertIn("bill", err)
                self.assertNotIn("Traceback", err)

    def test_r6_bad_tip(self):
        for bad in self.BAD:
            with self.subTest(tip=bad):
                code, out, err = run("100", bad)
                self.assertNotEqual(code, 0)
                self.assertEqual(out.strip(), "")
                self.assertIn("not a valid number", err)
                self.assertIn("tip", err)
                self.assertNotIn("Traceback", err)

    def test_r6_non_ascii_digits(self):
        # What if: Arabic-Indic digits; must not crash. Accepting or rejecting is both tolerable,
        # but a traceback is not.
        code, out, err = run("١٠٠", "10")
        self.assertNotIn("Traceback", err)

    def test_r6_non_ascii_digits_rejected(self):
        # App now rejects non-ASCII digits on purpose: check it does so per R6 (message, no total, exit != 0).
        for args, name in [(("١٠٠", "10"), "bill"), (("100", "١٠"), "tip"), (("１００", "10"), "bill")]:
            with self.subTest(args=args):
                code, out, err = run(*args)
                self.assertNotEqual(code, 0)
                self.assertEqual(out.strip(), "")
                self.assertIn("not a valid number", err)
                self.assertIn(name, err)


class R7WrongCount(unittest.TestCase):
    def test_r7_counts(self):
        for args in [(), ("100",), ("100", "10", "5")]:
            with self.subTest(args=args):
                code, out, err = run(*args)
                self.assertNotEqual(code, 0)
                self.assertIn("Usage", out + err)
                self.assertIn("<bill> <tip_percent>", out + err)
                self.assertNotIn("Traceback", err)
                self.assertNotIn("£", out)


class R8StdlibOffline(unittest.TestCase):
    def test_r8_imports_are_stdlib(self):
        with open(APP, encoding="utf-8") as f:
            tree = ast.parse(f.read())
        mods = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                mods.update(a.name.split(".")[0] for a in node.names)
            elif isinstance(node, ast.ImportFrom):
                mods.add((node.module or "").split(".")[0])
        stdlib = getattr(sys, "stdlib_module_names", None)
        self.assertIsNotNone(stdlib)
        self.assertTrue(mods <= set(stdlib), f"non-stdlib: {mods - set(stdlib)}")
        for net in ("socket", "urllib", "http", "requests", "ssl"):
            self.assertNotIn(net, mods)

    def test_r8_works_with_sockets_disabled(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "sitecustomize.py"), "w") as f:
                f.write("import socket\n"
                        "def _no(*a, **k): raise RuntimeError('network used')\n"
                        "socket.socket = _no\nsocket.create_connection = _no\nsocket.getaddrinfo = _no\n")
            env = dict(os.environ, PYTHONPATH=d)
            code, out, err = run("100", "10", env=env)
            self.assertEqual((code, out.strip()), (0, "£110.00"), err)


if __name__ == "__main__":
    unittest.main()
