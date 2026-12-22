#!/usr/bin/env python3
"""Tip calculator: python3 app/tip.py <bill> <tip_percent>  ->  prints total in pounds."""
import re
import sys
from decimal import Decimal, ROUND_HALF_UP, localcontext

USAGE = "Usage: python3 app/tip.py <bill> <tip_percent>   (example: python3 app/tip.py 100 10)"
# ASCII digits only: non-English digits such as "\u0661\u0660\u0660" are rejected on purpose.
NUMBER = re.compile(r"-?([0-9]+(\.[0-9]*)?|\.[0-9]+)")


def parse(text, name):
    """Turn text into an exact Decimal, or raise ValueError with a clear message."""
    t = text.strip()
    if not NUMBER.fullmatch(t):
        raise ValueError(f"Error: the {name} '{text}' is not a valid number.")
    value = Decimal(t)
    if value < 0:
        raise ValueError(f"Error: the {name} is negative ({text}). It must be 0 or more.")
    return value.copy_abs()  # already known >= 0; this turns -0 into 0


def total(bill, tip_percent):
    """Bill plus tip, rounded to the nearest penny (halves round up)."""
    with localcontext() as ctx:
        # Enough precision for the exact result, so there is only one rounding step.
        digits = len(bill.as_tuple().digits) + len(tip_percent.as_tuple().digits)
        ctx.prec = digits * 2 + abs(bill.as_tuple().exponent) + abs(tip_percent.as_tuple().exponent) + 20
        raw = bill + bill * tip_percent / Decimal(100)
        return raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def main(argv):
    if len(argv) != 2:
        print(USAGE, file=sys.stderr)
        return 2
    try:
        bill = parse(argv[0], "bill")
        tip = parse(argv[1], "tip percentage")
    except ValueError as err:
        print(err, file=sys.stderr)
        return 1
    print(f"\u00a3{total(bill, tip)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
