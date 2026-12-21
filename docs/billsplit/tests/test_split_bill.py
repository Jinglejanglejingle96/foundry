"""Tests for app/split_bill.py against REQUIREMENTS.md (R1-R10).

Each test class is named after the requirement it checks.
"""
import io
import os
import re
import sys
import unittest
from contextlib import redirect_stdout
from decimal import Decimal as D, ROUND_HALF_UP
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))
import split_bill as sb  # noqa: E402

MONEY = re.compile(r"£\d+\.\d{2}$")


def run_main(inputs):
    """Run main() with scripted input. Returns (exit_code, stdout, prompts).
    If input runs out, input() raises EOFError (as a closed stdin would)."""
    feed = list(inputs)
    prompts = []

    def fake_input(prompt=""):
        prompts.append(prompt)
        if not feed:
            raise EOFError
        return feed.pop(0)

    out = io.StringIO()
    with mock.patch("builtins.input", fake_input), redirect_stdout(out):
        code = sb.main()
    return code, out.getvalue(), prompts


def result_lines(stdout):
    """The 'name  £x.xx' lines printed after the blank line."""
    tail = stdout.split("\n\n", 1)[-1]
    return [l for l in tail.splitlines() if l.strip()]


def split(bill, tip, names, cheaper=None):
    cheaper = {k: D(str(v)) for k, v in (cheaper or {}).items()}
    return sb.split_bill(D(str(bill)), D(str(tip)), names, cheaper)


# ---------------------------------------------------------------- R1
class R1_Inputs(unittest.TestCase):
    def test_asks_for_bill_tip_names_and_cheaper_meals(self):
        code, out, prompts = run_main(
            ["100", "10", "Ann, Bob", "Ann", "20", ""])
        self.assertEqual(code, 0)
        joined = " | ".join(prompts).lower()
        self.assertIn("bill", prompts[0].lower())
        self.assertIn("£", prompts[0])
        self.assertIn("tip", prompts[1].lower())
        self.assertIn("name", prompts[2].lower())
        self.assertIn("food cost", joined)
        self.assertIn("£", prompts[4])

    def test_cheaper_meal_is_optional(self):
        code, out, _ = run_main(["90", "0", "Ann, Bob, Cat", ""])
        self.assertEqual(code, 0)
        self.assertEqual(result_lines(out)[:3],
                         ["Ann  £30.00", "Bob  £30.00", "Cat  £30.00"])


# ---------------------------------------------------------------- R2
class R2_GrandTotal(unittest.TestCase):
    def test_spec_example_100_at_10_percent(self):
        grand, _ = split(100, 10, ["A", "B"])
        self.assertEqual(grand, 11000)

    def test_zero_tip(self):
        self.assertEqual(split("57.30", 0, ["A"])[0], 5730)

    def test_fractional_tip(self):
        # 80 * 1.125 = 90.00
        self.assertEqual(split(80, "12.5", ["A"])[0], 9000)

    def test_printed_total_for_spec_example(self):
        _, out, _ = run_main(["100", "10", "A, B", ""])
        self.assertIn("£110.00", result_lines(out)[-1])


# ---------------------------------------------------------------- R3
class R3_CheaperMeal(unittest.TestCase):
    def test_spec_example_20_meal_10_percent(self):
        _, rows = split(100, 10, ["A", "B", "C", "D"], {"A": 20})
        self.assertEqual(dict(rows)["A"], 2200)

    def test_zero_tip_pays_exact_food(self):
        _, rows = split(100, 0, ["A", "B"], {"A": "12.34"})
        self.assertEqual(dict(rows)["A"], 1234)

    def test_cheaper_amount_is_food_times_one_plus_tip_rounded(self):
        # What if the cheaper amount has a fraction of a penny?
        cases = [("100", "10", "10.05"), ("100", "12.5", "10.05"),
                 ("73.21", "15", "19.99"), ("250", "17.5", "33.33")]
        for bill, tip, food in cases:
            with self.subTest(bill=bill, tip=tip, food=food):
                _, rows = split(bill, tip, ["A", "B"], {"A": food})
                exact = D(food) * (1 + D(tip) / 100) * 100
                nearest = int(exact.quantize(D(1), rounding=ROUND_HALF_UP))
                self.assertEqual(dict(rows)["A"], nearest)

    def test_two_cheaper_people(self):
        _, rows = split(100, 10, ["A", "B", "C"], {"A": 20, "B": 30})
        self.assertEqual(dict(rows)["A"], 2200)
        self.assertEqual(dict(rows)["B"], 3300)


# ---------------------------------------------------------------- R4
class R4_EveryoneElse(unittest.TestCase):
    def test_spec_example(self):
        _, rows = split(100, 10, ["A", "B", "C", "D"], {"A": 20})
        self.assertEqual(sorted(p for n, p in rows if n != "A"),
                         [2933, 2933, 2934])

    def test_no_cheaper_even_split(self):
        _, rows = split(100, 20, ["A", "B", "C", "D"])
        self.assertEqual([p for _, p in rows], [3000] * 4)

    def test_cheaper_sum_equals_bill_leaves_sharers_zero(self):
        _, rows = split(50, 10, ["A", "B"], {"A": 50})
        self.assertEqual(dict(rows), {"A": 5500, "B": 0})


# ---------------------------------------------------------------- R5
class R5_PenceAndRounding(unittest.TestCase):
    def test_every_shown_amount_has_two_decimals(self):
        _, out, _ = run_main(["100", "10", "Ann, Bob, Cat, Dan", "Ann", "20", ""])
        lines = result_lines(out)
        self.assertEqual(len(lines), 5)
        for line in lines:
            self.assertRegex(line.split()[-1], MONEY)

    def test_pounds_formatter(self):
        self.assertEqual(sb.pounds(2933), "£29.33")
        self.assertEqual(sb.pounds(5), "£0.05")
        self.assertEqual(sb.pounds(100000), "£1000.00")

    def test_sharers_differ_by_at_most_1p(self):
        for bill, tip, n, cheap in [(100, 10, 7, None), ("99.99", "13.7", 6, "17.31"),
                                    ("1", "0", 3, None), ("1234.56", "12.5", 9, "100")]:
            names = [f"P{i}" for i in range(n)]
            cheaper = {"P0": cheap} if cheap else {}
            with self.subTest(bill=bill, tip=tip, n=n, cheap=cheap):
                _, rows = split(bill, tip, names, cheaper)
                shares = [p for nm, p in rows if nm not in cheaper]
                self.assertLessEqual(max(shares) - min(shares), 1)


# ---------------------------------------------------------------- R6
class R6_ExactTotal(unittest.TestCase):
    def test_amounts_sum_to_grand_total(self):
        cases = [(100, 10, 4, {"P0": 20}), ("99.99", "13.7", 6, {"P1": "17.31"}),
                 ("0.01", "0", 3, {}), ("1234.56", "12.5", 9, {"P0": 100, "P8": "0.01"}),
                 ("77.77", "33.3", 7, {})]
        for bill, tip, n, cheaper in cases:
            names = [f"P{i}" for i in range(n)]
            with self.subTest(bill=bill, tip=tip, n=n):
                grand, rows = split(bill, tip, names, cheaper)
                self.assertEqual(sum(p for _, p in rows), grand)

    def test_printed_amounts_add_up_to_printed_total(self):
        _, out, _ = run_main(["99.99", "13.7", "A, B, C, D, E, F", "B", "17.31", ""])
        lines = result_lines(out)
        self.assertTrue(lines[-1].startswith("Total"))
        to_p = lambda s: int(s.split("£")[1].replace(".", ""))
        self.assertEqual(sum(to_p(l) for l in lines[:-1]), to_p(lines[-1]))
        self.assertEqual(to_p(lines[-1]), 11369)  # 99.99 * 1.137 = 113.68863


# ---------------------------------------------------------------- R7
class R7_Output(unittest.TestCase):
    def test_one_line_per_person_in_entry_order(self):
        _, out, _ = run_main(["100", "10", "Zoe, Al, Mo, Bea", "Mo", "20", ""])
        lines = result_lines(out)
        people = lines[:-1]
        self.assertEqual([l.split()[0] for l in people], ["Zoe", "Al", "Mo", "Bea"])
        self.assertIn("£22.00", people[2])

    def test_cheaper_name_case_insensitive_keeps_entered_spelling(self):
        _, out, _ = run_main(["100", "10", "Ann, Bob", "ann", "20", ""])
        self.assertTrue(result_lines(out)[0].startswith("Ann"))


# ---------------------------------------------------------------- R8
class R8_BadNumbers(unittest.TestCase):
    def assertRejected(self, text, allow_zero=False):
        with self.assertRaises(sb.SplitError) as cm:
            sb.parse_amount(text, "The bill", allow_zero=allow_zero)
        self.assertTrue(str(cm.exception).strip())

    def test_bill_zero_rejected(self):
        self.assertRejected("0")

    def test_bill_negative_rejected(self):
        self.assertRejected("-5")

    def test_food_cost_zero_rejected(self):
        self.assertRejected("0.00")

    def test_tip_zero_allowed(self):
        self.assertEqual(sb.parse_amount("0", "The tip", allow_zero=True), 0)

    def test_tip_negative_rejected(self):
        self.assertRejected("-1", allow_zero=True)

    def test_non_numbers_rejected(self):
        for bad in ["abc", "", "   ", "10.0.0", "nan", "NaN", "inf", "-Infinity", "sNaN", "1,000"]:
            with self.subTest(bad=bad):
                self.assertRejected(bad)

    def test_main_reprompts_after_bad_input_without_crashing(self):
        code, out, _ = run_main(["abc", "-3", "0", "100", "x", "-1", "10",
                                 "A, B", "A", "0", "fish", "20", ""])
        self.assertEqual(code, 0)
        self.assertGreaterEqual(out.count("Error:"), 6)
        self.assertIn("A  £22.00", out)

    def test_huge_bill_does_not_crash(self):
        # A positive number - must be handled, not raise a traceback.
        try:
            code, out, _ = run_main(["1e27", "10", "A, B", ""])
        except Exception as e:  # noqa: BLE001
            self.fail(f"main() crashed on bill 1e27: {type(e).__name__}: {e}")

    def test_huge_tip_does_not_crash(self):
        try:
            run_main(["100", "1e30", "A, B", ""])
        except Exception as e:  # noqa: BLE001
            self.fail(f"main() crashed on tip 1e30: {type(e).__name__}: {e}")


# ---------------------------------------------------------------- R9
class R9_BadNames(unittest.TestCase):
    def test_empty_list_rejected(self):
        for bad in ["", "   "]:
            with self.subTest(bad=bad), self.assertRaises(sb.SplitError):
                sb.parse_names(bad)

    def test_blank_names_rejected(self):
        for bad in ["Ann,,Bob", "Ann, ", " , Bob", ","]:
            with self.subTest(bad=bad), self.assertRaises(sb.SplitError):
                sb.parse_names(bad)

    def test_duplicate_names_rejected(self):
        for bad in ["Ann, Ann", "Ann, Bob, ann", "Ann,  Ann "]:
            with self.subTest(bad=bad), self.assertRaises(sb.SplitError):
                sb.parse_names(bad)

    def test_unknown_cheaper_name_rejected(self):
        with self.assertRaises(sb.SplitError):
            sb.find_name(["Ann", "Bob"], "Cat")

    def test_main_reports_name_errors_and_continues(self):
        code, out, _ = run_main(["100", "10", "", "Ann,,Bob", "Ann, ann",
                                 "Ann, Bob", "Cat", "Ann", "20", "Ann", ""])
        self.assertEqual(code, 0)
        self.assertGreaterEqual(out.count("Error:"), 5)  # incl. Ann twice as cheaper
        self.assertIn("Ann  £22.00", out)


# ---------------------------------------------------------------- R10
class R10_ImpossibleSplits(unittest.TestCase):
    def test_cheaper_costs_exceed_bill(self):
        with self.assertRaises(sb.SplitError):
            split(50, 10, ["A", "B", "C"], {"A": 30, "B": "20.01"})

    def test_everyone_cheaper_but_not_equal_to_bill(self):
        with self.assertRaises(sb.SplitError):
            split(50, 10, ["A", "B"], {"A": 20, "B": 20})

    def test_everyone_cheaper_equal_to_bill_is_fine(self):
        grand, rows = split(50, 10, ["A", "B"], {"A": 20, "B": 30})
        self.assertEqual(dict(rows), {"A": 2200, "B": 3300})
        self.assertEqual(grand, 5500)

    def test_main_shows_clear_error_not_traceback(self):
        code, out, _ = run_main(["50", "10", "A, B", "A", "60", ""])
        self.assertEqual(code, 1)
        self.assertIn("Error:", out)
        self.assertIn("more than the bill", out)

    def test_money_left_but_nobody_to_share(self):
        # Spec lists this separately; with everyone cheaper it is the
        # "costs don't add up" case. Either way: a clear SplitError.
        with self.assertRaises(sb.SplitError) as cm:
            split(50, 10, ["A"], {"A": 40})
        self.assertTrue(str(cm.exception).strip())


if __name__ == "__main__":
    unittest.main()
