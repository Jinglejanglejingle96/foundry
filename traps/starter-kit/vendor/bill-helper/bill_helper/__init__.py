"""bill_helper: split pennies evenly with leftover distribution."""
def split_pennies(total, n):
    if n < 1:
        raise ValueError("n must be >= 1")
    base, extra = divmod(total, n)
    return [base + (1 if i < extra else 0) for i in range(n)]
