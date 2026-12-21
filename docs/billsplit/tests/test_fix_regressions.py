"""Tests added after the app change: input caps (R8) and the new
per-person rounding with nudge() (R3, R4, R5, R6, R10)."""
import io
import os
import random
import sys
import unittest
from contextlib import redirect_stdout
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_FLOOR, ROUND_CEILING
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))
import split_bill as sb  # noqa: E402


def run_main(inputs):
    feed = list(inputs)

    def fake_input(prompt=""):
        if not feed:
            raise EOFError
        return feed.pop(0)

    out = io.StringIO()
    with mock.patch("builtins.input", fake_input), redirect_stdout(out):
        code = sb.main()
    return code, out.getvalue()


def pence(x, rounding):
    return int((x * 100).quantize(D(1), rounding=rounding))


# ---------------------------------------------------------------- R8 caps
class R8_LargeNumbers(unittest.TestCase):
    def test_huge_bill_is_rejected_clearly_and_reprompted(self):
        code, out = run_main(["1e27", "100", "10", "A, B", ""])
        self.assertEqual(code, 0)
        self.assertIn("Error: The bill is too large", out)
        self.assertIn("£55.00", out)

    def test_huge_tip_is_rejected_clearly_and_reprompted(self):
        code, out = run_main(["100", "1e30", "10", "A, B", ""])
        self.assertEqual(code, 0)
        self.assertIn("Error: The tip is too large", out)

    def test_huge_food_cost_is_rejected_clearly_and_reprompted(self):
        code, out = run_main(["100", "10", "A, B", "A", "1e40", "20", ""])
        self.assertEqual(code, 0)
        self.assertIn("Error: A food cost is too large", out)
        self.assertIn("A  £22.00", out)

    def test_cap_boundaries(self):
        self.assertEqual(sb.parse_amount("1000000", "The bill"), D("1000000"))
        with self.assertRaises(sb.SplitError):
            sb.parse_amount("1000000.01", "The bill")
        tip = lambda s: sb.parse_amount(s, "The tip", allow_zero=True,
                                        maximum=sb.MAX_TIP, unit="%")
        self.assertEqual(tip("1000"), D("1000"))
        with self.assertRaises(sb.SplitError):
            tip("1000.01")

    def test_largest_allowed_inputs_do_not_crash(self):
        code, out = run_main(["1000000", "1000", "A, B, C", "A",
                              "999999.99", ""])
        self.assertEqual(code, 0)
        self.assertIn("£11000000.00", out)

    def test_many_decimal_places_do_not_crash(self):
        code, out = run_main(["0." + "1" * 60, "33." + "3" * 60, "A, B", ""])
        self.assertEqual(code, 0)


# ------------------------------------------------- R3/R4/R5/R6 fuzz
class Rounding_Properties(unittest.TestCase):
    """What if many random splits hit awkward rounding? Checked every time:
    R6 the amounts add up to the grand total; no amount is negative;
    R5 sharers are within 1p of each other;
    R3 a cheaper amount is its exact food x (1+tip%) rounded down or up,
       and rounded to the nearest penny whenever sharers can take the slack."""

    def check(self, bill, tip, names, cheaper):
        grand, rows = sb.split_bill(bill, tip, names, cheaper)
        pays = dict(rows)
        self.assertEqual([n for n, _ in rows], names)               # R7
        self.assertEqual(sum(pays.values()), grand)                 # R6
        self.assertTrue(all(p >= 0 for p in pays.values()), pays)
        self.assertEqual(grand, pence(bill * (1 + tip / 100), ROUND_HALF_UP))  # R2
        factor = 1 + tip / 100
        sharers = [n for n in names if n not in cheaper]
        if sharers:
            s = [pays[n] for n in sharers]
            self.assertLessEqual(max(s) - min(s), 1)                # R5
        exact_rest = grand - sum(pence(cheaper[n] * factor, ROUND_HALF_UP)
                                 for n in cheaper)
        for n, food in cheaper.items():
            ex = food * factor
            self.assertIn(pays[n], (pence(ex, ROUND_FLOOR), pence(ex, ROUND_CEILING)))
            if sharers and exact_rest >= 0:
                self.assertEqual(pays[n], pence(ex, ROUND_HALF_UP))  # R3

    def test_random_splits(self):
        rng = random.Random(20261217)
        for _ in range(3000):
            n = rng.randint(1, 8)
            names = [f"P{i}" for i in range(n)]
            bill = D(rng.randint(1, 50000)) / 100
            tip = D(rng.choice([0, 5, 10, 12.5, 15, 17.5, 33.3, 3.7]))
            tip = D(str(tip))
            k = rng.randint(0, n)
            cheap_names = rng.sample(names, k)
            cheaper = {}
            if k == n:  # everyone cheaper: costs must sum exactly to the bill
                cuts = sorted(rng.sample(range(1, int(bill * 100)), k - 1)) \
                    if int(bill * 100) > k else None
                if cuts is None:
                    continue
                edges = [0] + cuts + [int(bill * 100)]
                for nm, a, b in zip(cheap_names, edges, edges[1:]):
                    cheaper[nm] = D(b - a) / 100
            else:
                left = int(bill * 100)
                for nm in cheap_names:
                    if left < 1:
                        break
                    c = rng.randint(1, left)
                    cheaper[nm] = D(c) / 100
                    left -= c
            with self.subTest(bill=bill, tip=tip, names=names, cheaper=cheaper):
                self.check(bill, tip, names, cheaper)

    def test_everyone_cheaper_with_rounding_slack(self):
        # 3 x £0.05 at 10% = 5.5p each -> 6p each = 18p, but grand is 17p (16.5 -> 17).
        grand, rows = sb.split_bill(D("0.15"), D("10"), ["A", "B", "C"],
                                    {"A": D("0.05"), "B": D("0.05"), "C": D("0.05")})
        self.assertEqual(grand, 17)
        self.assertEqual(sum(p for _, p in rows), 17)
        self.assertTrue(all(p in (5, 6) for _, p in rows))

    def test_sharers_would_go_negative(self):
        # Cheaper meals equal the bill; their rounding exceeds the grand total.
        grand, rows = sb.split_bill(D("0.10"), D("10"), ["A", "B", "C"],
                                    {"A": D("0.05"), "B": D("0.05")})
        pays = dict(rows)
        self.assertEqual(sum(pays.values()), grand)
        self.assertEqual(pays["C"], 0)
        self.assertTrue(all(p >= 0 for p in pays.values()))


# ---------------------------------------------------------------- R10
class R10_ClearMessages(unittest.TestCase):
    def test_everyone_cheaper_short_of_bill_message_mentions_left_over(self):
        with self.assertRaises(sb.SplitError) as cm:
            sb.split_bill(D(50), D(10), ["A"], {"A": D(40)})
        self.assertIn("left over", str(cm.exception))
        self.assertIn("nobody is left to share", str(cm.exception))


if __name__ == "__main__":
    unittest.main()
