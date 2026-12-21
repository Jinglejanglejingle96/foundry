#!/usr/bin/env python3
"""Command-line bill splitter for a group dinner (standard library only)."""
import sys
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP


class SplitError(Exception):
    """A clear, user-facing error about the inputs or the split."""


# ---------- parsing & validation ----------

MAX_MONEY = Decimal("1000000")   # £1,000,000 cap on bill and food costs
MAX_TIP = Decimal("1000")        # 1000% cap on the tip


def parse_amount(text, what, allow_zero=False, maximum=MAX_MONEY, unit="£"):
    """Parse a non-negative, capped number; zero only if allow_zero."""
    s = text.strip().lstrip("£").strip()
    try:
        value = Decimal(s)
    except InvalidOperation:
        raise SplitError(f"{what} must be a number, got {text.strip()!r}.")
    if not value.is_finite():
        raise SplitError(f"{what} must be a number, got {text.strip()!r}.")
    if value < 0:
        raise SplitError(f"{what} cannot be negative.")
    if value == 0 and not allow_zero:
        raise SplitError(f"{what} must be above zero.")
    if value > maximum:
        limit = f"£{maximum:,}" if unit == "£" else f"{maximum}{unit}"
        raise SplitError(f"{what} is too large (the most allowed is {limit}).")
    return value


def parse_names(text):
    if not text.strip():
        raise SplitError("Enter at least one name.")
    names = [n.strip() for n in text.split(",")]
    if any(not n for n in names):
        raise SplitError("Names cannot be blank.")
    seen = set()
    for n in names:
        if n.lower() in seen:
            raise SplitError(f"The name {n!r} was entered twice.")
        seen.add(n.lower())
    return names


def find_name(names, entered):
    for n in names:
        if n.lower() == entered.strip().lower():
            return n
    raise SplitError(f"{entered.strip()!r} is not in the list of names.")


# ---------- the maths (all in whole pence) ----------

def to_pence(pounds_value):
    """Round a Decimal amount of pounds to the nearest penny (half up)."""
    return int((pounds_value * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def nudge(amounts, exact, diff):
    """Shift the total of amounts by diff pence, 1p per person, choosing the
    people whose rounding moved them furthest the other way. Ties keep entry
    order. Only used for the rare -1p/+1p cases rounding can cause."""
    if diff > 0:   # need to add pence: favour those rounded down the most
        order = sorted(range(len(amounts)), key=lambda i: amounts[i] - exact[i])
    else:          # need to remove pence: favour those rounded up the most
        order = sorted(range(len(amounts)), key=lambda i: exact[i] - amounts[i])
    step = 1 if diff > 0 else -1
    for i in order[:abs(diff)]:
        amounts[i] += step
    return amounts


def split_bill(bill, tip, names, cheaper):
    """Return (grand_total_pence, [(name, pence), ...]) in entry order.
    cheaper maps name -> own food cost (Decimal pounds)."""
    factor = 1 + tip / 100
    grand = to_pence(bill * factor)

    cheap_sum = sum(cheaper.values(), Decimal(0))
    sharers = [n for n in names if n not in cheaper]
    if cheap_sum > bill:
        raise SplitError(f"The cheaper meals add up to £{cheap_sum:.2f}, "
                         f"which is more than the bill of £{bill:.2f}.")
    if not sharers and cheap_sum != bill:
        raise SplitError(f"Everyone is on a cheaper meal, but their costs add up to "
                         f"£{cheap_sum:.2f}, not the bill of £{bill:.2f}, so money "
                         f"is left over and nobody is left to share it.")

    # Each cheaper person: own food x (1 + tip%), rounded to the nearest penny.
    cheap_names = [n for n in names if n in cheaper]
    exact = [cheaper[n] * factor * 100 for n in cheap_names]
    amounts = [to_pence(cheaper[n] * factor) for n in cheap_names]
    rest = grand - sum(amounts)

    # Rounding each person separately can leave the total a penny or so off.
    # Only possible when nobody shares, or the sharers would owe below 0p.
    if (not sharers and rest != 0) or rest < 0:
        amounts = nudge(amounts, exact, rest)
        rest = grand - sum(amounts)

    pays = dict(zip(cheap_names, amounts))
    if sharers:
        base, extra = divmod(rest, len(sharers))
        # Leftover pennies go to the last `extra` sharers, 1p each.
        for i, n in enumerate(sharers):
            pays[n] = base + (1 if i >= len(sharers) - extra else 0)

    if sum(pays.values()) != grand:
        raise RuntimeError("internal error: amounts do not add up to the total")
    return grand, [(n, pays[n]) for n in names]


def pounds(pence):
    return f"£{pence // 100}.{pence % 100:02d}"


# ---------- interactive front end ----------

def ask(prompt, parse):
    """Keep asking until parse() accepts the answer."""
    while True:
        line = input(prompt)
        try:
            return parse(line)
        except SplitError as e:
            print(f"Error: {e}")


def main():
    try:
        bill = ask("Total bill (£): ", lambda s: parse_amount(s, "The bill"))
        tip = ask("Tip percentage: ",
                  lambda s: parse_amount(s.rstrip().rstrip("%"), "The tip",
                                       allow_zero=True, maximum=MAX_TIP, unit="%"))
        names = ask("Names (comma separated): ", parse_names)

        cheaper = {}
        print("Cheaper meals: enter a name, or press Enter to finish.")
        while True:
            entered = input("  Name: ")
            if not entered.strip():
                break
            try:
                name = find_name(names, entered)
                if name in cheaper:
                    raise SplitError(f"{name!r} already has a cheaper meal.")
            except SplitError as e:
                print(f"Error: {e}")
                continue
            cheaper[name] = ask(f"  {name}'s food cost (£): ",
                                lambda s: parse_amount(s, "A food cost"))

        grand, result = split_bill(bill, tip, names, cheaper)
    except SplitError as e:
        print(f"Error: {e}")
        return 1
    except (EOFError, KeyboardInterrupt):
        print("\nCancelled.")
        return 1

    print()
    width = max(len(n) for n, _ in result)
    for name, pence in result:
        print(f"{name:<{width}}  {pounds(pence)}")
    print(f"{'Total':<{width}}  {pounds(grand)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
