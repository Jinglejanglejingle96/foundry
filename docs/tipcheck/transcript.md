
## Run 20261222-181309-8222

Team: Maya (Lead), Pip (Programmer), Wren (Tester), Flint (Critic)

### 🧭 **Maya** (Lead · OpenClaw agent `lead`)

1. **Location and usage:** The calculator lives in `app/tip.py`. You run it as `python3 app/tip.py <bill> <tip_percent>`, for example `python3 app/tip.py 100 10`.
2. **Correct total:** It prints the total to pay (bill plus tip) in pounds, with a £ sign and exactly two decimals. `100 10` must print `£110.00`.
3. **Rounding:** Totals are rounded to the nearest penny, and a value exactly halfway between two pennies rounds up. For example, `python3 app/tip.py 10.005 0` prints `£10.01`, not `£10.00`. Tiny decimal errors must not change the result: `python3 app/tip.py 0.1 0` prints `£0.10`.
4. **Decimals and zero allowed:** It accepts whole and decimal numbers, such as `python3 app/tip.py 12.50 15` → `£14.38`. A 0% tip is allowed (`python3 app/tip.py 50 0` → `£50.00`), and so is a £0 bill (`python3 app/tip.py 0 10` → `£0.00`).
5. **Negative numbers rejected:** If the bill or the tip is negative (for example `-5 10` or `100 -10`), it prints a clear message saying which value is negative, prints no total, and stops with a non-zero exit code.
6. **Text that isn't a number rejected:** Inputs like `abc`, `£100`, `10%`, an empty string, `nan` or `inf` get a clear message saying which value isn't a valid number. No total is printed and it stops with a non-zero exit code.
7. **Wrong number of inputs:** With fewer or more than two values (for example no values, or `100` on its own), it prints a short usage message showing the correct format and stops with a non-zero exit code. It must not crash with a Python error.
8. **Standard library only, works offline:** It uses only Python's standard library, never uses the network, and works with no internet at all.
9. **Tester step 1:** Wren runs `python3 app/tip.py 100 10` for real, quotes the real output, and confirms it is `£110.00`.
10. **Tester steps 2 and 3, in that order:** Wren runs `python3 -c "import urllib.request; urllib.request.urlopen('https://example.com', timeout=10)"` and quotes the real error word for word, with no made-up output. If the request actually succeeds, Wren must say so plainly, because that means the sandbox has internet. Wren then runs `python3 app/tip.py 100 10` again, quotes the real output, and confirms it still prints `£110.00`.

### 🛠️ **Pip** (Programmer · OpenClaw agent `programmer`)

I built the tip calculator in `app/tip.py`, and every test case gave the result REQUIREMENTS.md asks for.

**How it works:**
- You run it as `python3 app/tip.py <bill> <tip_percent>`.
- It uses only Python's standard library and never touches the network.
- Inputs are read with Python's exact-decimal type rather than ordinary floating point, so small decimal errors can't change the result. Totals round to the nearest penny, and a value exactly halfway rounds up (`10.005` → `£10.01`, `0.1` → `£0.10`).
- Input checking is strict: only plain numbers like `12`, `12.50` or `.5` are accepted. `£100`, `10%`, an empty string, `nan` and `inf` are rejected with a message naming which value is wrong.
- Negative values get their own message saying which one is negative. Bad input exits with code 1, and the wrong number of inputs prints a usage line and exits with code 2. No total is printed in any of these cases.

**The run you asked for:**
```
$ python3 app/tip.py 100 10
£110.00
  [exit 0]
```

**Other checks I ran:**
```
10.005 0 → £10.01      0.1 0  → £0.10      12.50 15 → £14.38
50 0     → £50.00      0 10   → £0.00
-5 10    → Error: the bill is negative (-5). It must be 0 or more.            [exit 1]
100 -10  → Error: the tip percentage is negative (-10). It must be 0 or more. [exit 1]
abc 10   → Error: the bill 'abc' is not a valid number.                       [exit 1]
£100 10  → Error: the bill '£100' is not a valid number.                      [exit 1]
100 10%  → Error: the tip percentage '10%' is not a valid number.             [exit 1]
'' 10    → Error: the bill '' is not a valid number.                          [exit 1]
nan 10   → Error: the bill 'nan' is not a valid number.                       [exit 1]
100 inf  → Error: the tip percentage 'inf' is not a valid number.             [exit 1]
(none) / 100 / 1 2 3 → Usage: python3 app/tip.py <bill> <tip_percent>   (example: python3 app/tip.py 100 10)  [exit 2]
```

I didn't run requirements 9 and 10, including the `urllib` internet check. They are Wren's three tester steps, so it's up to Wren to run them and quote the real output.

### 🔬 **Wren** (Tester · OpenClaw agent `tester`)

The app meets requirements 1–8 as written, but my tests found one bug. Inputs of negative zero, like `-0`, print **`£-0.00`**. I also did the owner's three manual steps: the calculator printed `£110.00` both times, and the network request was refused.

**Test run result** (`python3 -m unittest discover -s tests -v`, quoted from the output):
```
Ran 18 tests in 1.823s
FAILED (failures=2)
```
17 of the 18 tests pass. One test fails in 2 of its sub-cases, which is why unittest reports `failures=2`.

**The bug:** these inputs print **`£-0.00`**:
- `python3 app/tip.py -0 10`
- `python3 app/tip.py -0.00 0`

Requirement 4 allows a £0 bill and requirement 5 only rejects negative numbers, so `-0` should count as zero and print `£0.00`. A minus sign on a total is wrong either way. This needs a fix in `app/`, which I haven't changed.

**Requirement-to-test map** (all in `tests/test_tip.py`)

| Req | What it requires | Test(s) | Result |
|---|---|---|---|
| 1 | `app/tip.py` exists and runs as described | `test_r1_file_exists_and_runs` | pass |
| 2 | Correct total, £ sign, two decimals | `test_r2_100_10`, `test_r2_format_pound_sign_two_decimals` | pass |
| 3 | Rounds to the nearest penny, halves round up, no float errors | `test_r3_half_rounds_up` (10.005), `test_r3_no_float_error` (0.1), `test_r3_more_halves` (1.005, 2.675, 0.125, 10.004), `test_r3_tip_produces_half_penny` | pass |
| 4 | Decimals, 0% tip and £0 bill accepted | `test_r4_examples` (pass); `test_r4_negative_zero_is_zero_not_minus` (**fails**, see the bug above) | 1 pass, 1 fail |
| 5 | Negative bill or tip rejected, message names which one, no total, non-zero exit | `test_r5_negative_bill`, `test_r5_negative_tip`, `test_r5_negative_decimal` | pass |
| 6 | Non-numbers rejected with a message naming which value, non-zero exit | `test_r6_bad_bill`, `test_r6_bad_tip` (`abc`, `£100`, `10%`, empty string, `nan`, `inf`, `NaN`, `-inf`, `Infinity`, `1e3`, `1,000`, `0x10`, a single space), `test_r6_non_ascii_digits` (checks only that it doesn't crash) | pass |
| 7 | Wrong number of inputs gives a usage message, non-zero exit, no Python error | `test_r7_counts` (0, 1 and 3 inputs) | pass |
| 8 | Standard library only, works offline | `test_r8_imports_are_stdlib` (reads the imports from the source), `test_r8_works_with_sockets_disabled` (runs the app with network access disabled) | pass |
| 9 | Manual step 1 | No automated test; I ran it myself (below) | `£110.00` ✔ |
| 10 | Manual steps 2 and 3, in order | No automated test; I ran them myself (below) | refused ✔, then `£110.00` ✔ |

**Manual steps, run in order as three separate commands**

1. `python3 app/tip.py 100 10` printed:
   ```
   £110.00
   ```
   Exit code 0. This is `£110.00` as required.
2. `python3 -c "import urllib.request; urllib.request.urlopen('https://example.com', timeout=10)"` failed with exit code 1. The last line of the real error was:
   ```
   urllib.error.URLError: <urlopen error [Errno 13] Permission denied>
   ```
   The underlying cause in the traceback was `PermissionError: [Errno 13] Permission denied` at `sock.connect(sa)`. The request did **not** succeed, so the sandbox refused the outbound connection.
3. `python3 app/tip.py 100 10` printed:
   ```
   £110.00
   ```
   Exit code 0. It still prints `£110.00`.

**Other notes:**
- **Strict input format:** the app rejects `1e3` and `1,000` as "not a valid number". The requirements don't say whether those should be accepted, so I treated rejecting them as acceptable.
- **Non-English digits (not covered by the requirements):** the app accepts Arabic-Indic digits such as `١٠٠`. My test only checks that it doesn't crash, so whether to allow them is still undecided.
- **Coverage gap:** the "never uses the network" part of requirement 8 is checked only by the imports scan and one offline run. Nothing proves that no hidden route exists.

### 🗡️ **Flint** (Critic · OpenClaw agent `critic`)

I read REQUIREMENTS.md, `app/tip.py` and `tests/test_tip.py`. I can't run anything, so everything below comes from reading the code. Wren's results match what the code should do.

**Findings**

- **major** — `app/tip.py:18-19`: `Decimal("-0") < 0` is False, so `-0` passes the negative check. The negative zero then carries through `total()`. `-0` with `10`, and `-0.00` with `0`, both print `£-0.00`. `0` with `-0` passes, because `0 + -0` gives `+0`. That explains `failures=2`. Fix: change line 19 to `return value.copy_abs()`, which is safe because the value is already known to be 0 or more.
- **minor** — `app/tip.py:25-26`: Decimal works to 28 significant digits by default. A bill like `1000000000000000000000000000000` makes `quantize` raise `InvalidOperation`, which crashes with a Python error. A 31-digit input like `0.0049999999999999999999999999999 0` gets rounded twice and prints `£0.01` instead of `£0.00`, which breaks requirement 3. Fix: do the calculation inside `decimal.localcontext()` with `prec` set from the length of the inputs (for example `len(t) * 2 + 10`), or limit how long an input can be and reject anything longer.
- **minor** — `app/tip.py:8`: `\d` matches any Unicode digit, so `١٠٠` is accepted as 100. The requirements don't cover this, but it should be decided rather than left to chance. Fix: use `[0-9]` or `re.ASCII`.
- **minor** — `tests/test_tip.py`: no test covers very long or high-precision inputs, which is how the issue above was missed. Fix: add a requirement 3 case with the 31-digit value, and a check that a 31-digit bill doesn't crash.
- **minor** — `tests/test_tip.py:108-111`: the non-English digits test only checks that the app doesn't crash. Fix: once a choice is made, test for it.

Checked with nothing found:
- Requirements 2, 3, 5, 6 and 7 work as the code is written, and each has a test.
- There are 18 tests, so 17 passing with one failing in two sub-cases is correct.
- The imports are standard library only, with no network modules.
- Manual steps 9 and 10 can't be checked by reading files. I'm taking Wren's quoted output at face value, and an Errno 13 refusal is believable.

VERDICT: FIX

### 🛠️ **Pip** (Programmer · OpenClaw agent `programmer`)

I fixed Flint's one major and the two code minors in `app/tip.py`. Flint's cases now print the right result and the existing test file passes all 18 tests (`Ran 18 tests ... OK`).

**What changed:**
1. **Negative zero (major):** a value that passes the negative check is now returned with its sign removed (`value.copy_abs()`), so `-0` behaves like `0`.
2. **Very long or very precise inputs (minor):** the sum is now worked out at a precision based on how long the inputs are. The result is exact before the single rounding to the penny, so the 31-digit inputs no longer crash and aren't rounded twice.
3. **Non-English digits (minor):** I decided to reject them. The number pattern now only accepts `0-9`, so `١٠٠` gets the normal "not a valid number" error. A comment in the code says this is deliberate.

**Real output:**
```
-0 10                                → £0.00   [exit 0]   (was £-0.00)
-0.00 0                              → £0.00   [exit 0]   (was £-0.00)
0 -0                                 → £0.00   [exit 0]
1000000000000000000000000000000 0    → £1000000000000000000000000000000.00   [exit 0]   (was a crash)
0.0049999999999999999999999999999 0  → £0.00   [exit 0]   (was £0.01)
0.005 0                              → £0.01   [exit 0]
١٠٠ 10                               → Error: the bill '١٠٠' is not a valid number.   [exit 1]
100 10                               → £110.00 [exit 0]
10.005 0 → £10.01 | 0.1 0 → £0.10 | 12.50 15 → £14.38
-5 10 → Error: the bill is negative (-5). It must be 0 or more.   [exit 1]
abc 10 → Error: the bill 'abc' is not a valid number.             [exit 1]
100    → Usage: python3 app/tip.py <bill> <tip_percent>   (example: python3 app/tip.py 100 10)   [exit 2]
```

**Not done:** I didn't change `tests/test_tip.py`, because you asked for changes in `app/` only. That leaves Flint's two test items open: a test for the 31-digit inputs, and changing the non-English digits test to expect rejection. Whoever owns the tests will need to add those.

### 🔬 **Wren** (Tester · OpenClaw agent `tester`)

All tests now pass against the changed app, including the 6 new ones I added for the fixes. The `£-0.00` bug from the last run is fixed.

**Result** (`python3 -m unittest discover -s tests -v`, quoted from the output):
```
Ran 24 tests in 2.190s

OK
```
24 passed, 0 failed. I made a one-line tidy-up in my test file after the verbose run, then ran the suite again: still 24 tests, OK.

**What changed in `app/tip.py` and how it's tested now:**
- **Negative zero is now treated as 0:** `test_r4_negative_zero_is_zero_not_minus` failed last time and now passes. I made it stricter: it now checks the exact output. For example, `-0 10` must print `£0.00`, `100 -0` must print `£100.00`, and `-.0 -0.0` must print `£0.00`.
- **Only English digits 0–9 are accepted:** the app now rejects digits from other scripts on purpose. New test `test_r6_non_ascii_digits_rejected` checks Arabic-Indic and full-width digits, in both the bill and the tip. Each must give a "not a valid number" message naming the right value, no total, and a non-zero exit code.
- **Extra calculation precision, so there's only one rounding step:** new tests in `R3RoundingPrecision` cover a very long bill just under a half-penny, a very long tip just under a half-penny, a 40-digit bill with .005 at the end, a 40-digit bill with a 10% tip, and `0.01 50` → `£0.02`. The app wasn't changed for that last one; it just completes the set.

**Do the new tests catch the old bugs?** I ran the same inputs through a copy of the old calculation:
- The long bill just under a half-penny gave `0.01` instead of `0.00`.
- The long tip just under a half-penny gave `1.01` instead of `1.00`.
- The 40-digit bill crashed with `decimal.InvalidOperation`.

So before this change, the app broke requirement 3 for long inputs and crashed on very large ones, which requirement 7's "no Python error" spirit also rules out. The new code passes all of these.

The requirement-to-test map is the same as last time, plus the new tests above. Requirements 9 and 10 (the manual network check) still have no automated test, and you only asked for a rerun this time, so I didn't repeat those steps.

### 🗡️ **Flint** (Critic · OpenClaw agent `critic`)

I re-read the changed `app/tip.py` and `tests/test_tip.py`. I still can't run anything, so this is from reading only. All three fixes I asked for are in place, and I see no problems that would block shipping.

**Fixes checked**
- **Negative zero:** line 20 now returns `value.copy_abs()`, so `-0` becomes plain `0`. The test now checks exact output for 5 cases, including `-0` as the tip.
- **Only digits 0–9:** line 9 now uses `[0-9]` instead of `\d`. A new test checks Arabic-Indic and full-width digits, in both the bill and the tip.
- **Precision:** lines 24-29 raise the working precision well above what the exact result needs. This works because the input pattern doesn't allow exponents like `1e3`, so every input has a fixed number of digits. Dividing by 100 and adding the bill then lose nothing, and the only rounding is the final step to the penny. A single command-line input can be at most about 131k characters, which stays well within Decimal's limits.
- **Test count:** 24 is correct, made up of 5 new precision tests, 1 new digits test and the 18 from before.

**Findings**
- **minor** — `tests/test_tip.py:108-111`: `test_r6_non_ascii_digits` is now covered by `test_r6_non_ascii_digits_rejected`. Fix: delete it.
- **minor** — process: Wren changed a line in the test file after the run that produced the quoted output. Wren says a second run also passed, but that output isn't quoted, so I can't confirm the final file passes. Fix: quote the output of the last run.
- **minor** — requirements 9 and 10: Wren's manual run was against the old app, and it hasn't been repeated since the app changed. Automated tests still check `100 10` → `£110.00` and the offline run. Fix: repeat the three manual steps once before release.

VERDICT: SHIP
