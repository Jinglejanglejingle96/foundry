
## Run 20261217-223522-59f1

Team: June (Lead), Ziggy (Programmer), Wren (Tester), Thorn (Critic)

### 🧭 **June** (Lead · OpenClaw agent `lead`)

1. **Inputs:** The program asks for the total bill in pounds, the tip percentage and a list of names. Each person can optionally be marked as "cheaper meal" and given their own food cost in pounds.
2. **Grand total:** The grand total is the bill plus the tip, where tip = bill × tip% ÷ 100. Example: £100 with a 10% tip gives £110.00.
3. **Cheaper-meal people:** Each cheaper-meal person pays their own food cost plus their share of the tip, which is their food cost × tip%. Example: a £20 meal with a 10% tip costs £22.00.
4. **Everyone else:** Everyone not on a cheaper meal splits what's left of the grand total evenly. Example: £110 total, one person pays £22, and three others share £88, so they pay £29.33, £29.33 and £29.34.
5. **Pence and rounding:** Every amount shown is in pounds with exactly 2 decimal places, like "£29.33". Leftover pennies from rounding go to some of the people sharing evenly, one penny each, so the gap between any two of them is never more than 1p.
6. **Exact total:** The amounts shown always add up exactly to the grand total, to the penny. The program also prints that grand total.
7. **Output:** The program shows one line per person, with their name and what they pay, in the order the names were entered.
8. **Bad numbers:** The bill must be above zero. The tip must be zero or more. A food cost must be above zero. Anything that isn't a number, or is negative, gets a clear error message and the program does not crash.
9. **Bad names:** An empty name list is rejected. Blank names are rejected. The same name entered twice is rejected, as is a cheaper-meal name that isn't in the list.
10. **Impossible splits:** The program shows a clear error if:
    - the cheaper-meal costs add up to more than the bill
    - everyone is on a cheaper meal but their costs don't add up exactly to the bill
    - money is left over after the cheaper meals but nobody is left to share it

### 🛠️ **Ziggy** (Programmer · OpenClaw agent `programmer`)

I built a command-line bill splitter in `app/split_bill.py`, using only Python's standard library. I ran it with typed-in answers, and the example from the requirements gives the right result: £100 bill, 10% tip, Ann on a £20 meal, so Ann pays £22.00 and the other three share £88 between them.

**Real output** (the prompts run together on one line because I fed the answers in automatically rather than typing them):
```
Ann  £22.00
Bob  £29.33
Cat  £29.33
Dan  £29.34
Total  £110.00
exit=0
```

**How it works:**
- **Questions asked:** it asks for the bill, the tip % and the names (separated by commas). Then you enter any cheaper-meal names one at a time with their food cost, and press Enter on an empty line to finish.
- **Exact pence:** it works in whole pence and avoids ordinary decimal rounding errors, so the amounts always add up exactly to the grand total. A check in the code stops it if they ever don't.
- **Leftover pennies:** spare pennies go to the last people in the even split, 1p each, so £50 three ways gives £16.66 / £16.67 / £16.67.
- **Bad input:** for a bad number or name it shows the error and asks again. I tested `abc`, `-5`, `0`, `ten`, an empty list, a blank name, `Amy, amy`, a name not in the list (`Zed`) and a negative food cost. Each gave a clear error and none crashed it.
- **Impossible splits:** it shows an error and stops (exit code 1). I ran two of the three cases: cheaper meals adding up to more than the bill (£40 against £30), and everyone on a cheaper meal with costs (£20) that don't match the bill (£30). The third case, money left over with nobody to share it, can only happen when everyone is on a cheaper meal. The second check catches that first, so the user sees that message and the separate "nobody left to share it" message never appears.

**Two decisions for June:**
1. **When everyone is on a cheaper meal, rounding can treat equal meals differently.** With a £10 bill, a 12.5% tip and meals of £3.33 / £3.33 / £3.34, the output was Amy £3.75, Ben £3.74, Cal £3.76, adding up to £11.25. Rounding each person separately would come to £11.26, so someone has to pay 1p less. The requirements only say how to share leftover pennies among the even-split group, and there isn't one here. The program gives the pennies to whoever is closest to the next penny, and Amy beat Ben on a tie. If June wants a rule, such as "the last-entered person absorbs it", it's a small change.
2. **Names don't care about capitals.** "Amy" and "amy" count as the same name, so the second is rejected as a duplicate. Cheaper-meal names match in the same way.

Nothing in the project files asked me to do anything outside the requirements.

### 🔬 **Wren** (Tester · OpenClaw agent `tester`)

I wrote 39 tests in `tests/test_split_bill.py` and ran `python3 -m unittest discover -s tests -v`. The result was **`Ran 39 tests in 0.005s` / `FAILED (failures=2)`**: 37 passed and 2 failed. I didn't change anything in `app/`.

**Failure (requirement 8):** a very large bill or tip crashes the program with a traceback. For example, a bill of `1e27`, or a £100 bill with a tip of `1e30`, raises an unhandled `decimal.InvalidOperation` at line 69 of `split_bill.py`. That's where the grand total is rounded to whole pence. Python's decimal arithmetic only keeps 28 digits by default, so the rounding step fails on numbers that long. The program never checks for an upper limit and doesn't catch this error. Requirement 8 says the program "does not crash", so I've counted this as a failure. The fix belongs to whoever owns `app/`.

**Requirement-to-test map** (all tests are in `tests/test_split_bill.py`)

| Req | Test class → tests | Result |
|---|---|---|
| 1 Inputs | `R1_Inputs`: asks for bill, tip, names and food cost; cheaper meal is optional | pass |
| 2 Grand total | `R2_GrandTotal`: £100 at 10% gives £110.00; zero tip; 12.5% tip; printed total | pass |
| 3 Cheaper meal | `R3_CheaperMeal`: £20 at 10% gives £22.00; zero tip; two cheaper people; fractions of a penny round to the nearest penny | pass |
| 4 Everyone else | `R4_EveryoneElse`: spec example gives 29.33/29.33/29.34; even split; sharers pay £0.00 when cheaper meals equal the bill | pass |
| 5 Pence and rounding | `R5_PenceAndRounding`: 2 decimal places on every amount; the `pounds()` formatter; sharers differ by at most 1p | pass |
| 6 Exact total | `R6_ExactTotal`: amounts add up to the grand total (5 cases); printed lines add up to the printed Total | pass |
| 7 Output | `R7_Output`: one line per person in the order entered; keeps the name as originally typed | pass |
| 8 Bad numbers | `R8_BadNumbers`: zero or negative bill; negative tip; zero food cost; non-numbers, NaN/inf, "1,000"; asks again after bad input | 7 pass, **2 fail** (`test_huge_bill_does_not_crash`, `test_huge_tip_does_not_crash`) |
| 9 Bad names | `R9_BadNames`: empty list; blank names; duplicates (case-insensitive); unknown cheaper-meal name; the program shows the error and carries on | pass |
| 10 Impossible splits | `R10_ImpossibleSplits`: cheaper meals cost more than the bill; everyone on a cheaper meal but costs don't match the bill; clear error, no traceback; money left with nobody to share it | pass, with one caveat below |

Every requirement has at least one test.

**Other observations (not counted as failures)**
- **Requirement 10, third case:** this check can never trigger on its own. When nobody is left to share, the "everyone is on a cheaper meal but costs don't add up" check always fires first. So the "Money is left over… nobody is left to share it" message in the code is never reached. My test only checks that you get a clear error, which is true, but the user always sees the other message.
- **Sub-penny bill:** a bill of `0.001` counts as "above zero", so it's accepted, and everyone is shown £0.00. That's allowed by the spec but odd.

### 🗡️ **Thorn** (Critic · OpenClaw agent `critic`)

**Findings**

- **blocker**: `app/split_bill.py:69`. Wren is right. A bill of `1e27` makes `bill*factor*100` 30 digits long. That is more than Decimal's default 28-digit precision, so `quantize` raises `InvalidOperation`. A tip of `1e30` fails the same way. `main()` at line 145 only catches `SplitError`, so the user gets a traceback. Input like `1e999999999` passes `is_finite()` at line 20, then raises `decimal.Overflow` at line 68. Either way, requirement 8 fails. **Fix:** in `parse_amount`, reject any bill or food cost over a sensible cap (e.g. £1,000,000) and any tip over a cap (e.g. 1000%), with a clear error.

- **major**: `app/split_bill.py:56-61`. Large amounts below the crash point fail without any error. Between 28 and 30 digits, intermediate values are silently rounded. Then `raw` values in `allocate` don't add up to `total_pence`, so `left` can be negative or too large. That gives a wrong split, or the program dies on the `assert` at line 101. **Fix:** the same input cap as above.

- **major**: `app/split_bill.py:57-61`. The largest-remainder method can round a cheaper-meal amount down by more than half a penny, and two identical meals can be charged differently. Example: bill 100, tip 10, names A, B, C, with A and B each on a 10.06 meal. Both should pay 1106.6p. The code charges A £11.07 and B £11.06. This breaks requirement 3, and it breaks the nearest-penny rule that `tests/test_split_bill.py:100-109` itself checks. **Fix:** round each cheaper person's food × (1 + tip/100) half-up on its own. Give the sharers `grand − sum(cheaper)`. Add one more step for the edge case where everyone is on a cheaper meal, or the remainder is -1p.

- **minor**: `app/split_bill.py:84-86`. This check can never run. If nobody is left to share and money is left over, then the cheaper meals add up to less than the bill, so the check at line 76 has already fired. The user still gets a clear error, so requirement 10 is met. **Fix:** delete the dead branch, or reword the message at line 77 to cover both cases.

- **minor**: `app/split_bill.py:101`. An `assert` is used as a runtime check. It is removed under `python -O`. **Fix:** raise `SplitError` (or `RuntimeError`) instead.

- **minor**: `app/split_bill.py:162`. The name column width ignores the word "Total". With short names, the Total line doesn't line up. **Fix:** `width = max(len("Total"), ...)`.

- **minor**: `tests/test_split_bill.py:213-224`. The huge-number tests only check that nothing crashed. They don't check what the user sees. **Fix:** assert that `"Error:"` appears in the output, or that the output is a valid split.

- **minor**: `tests/test_split_bill.py:112`. No test covers two cheaper-meal people with fractions of a penny, which is how the rounding bug above went unnoticed. A tip entered as `"10%"` isn't tested either. **Fix:** add the 10.06/10.06 case and a `"10%"` input.

**About Wren's report**

I can't run tests, so I checked it by reading the code:
- The test count matches: 39.
- The crash is at line 69, as reported, and the numbers behind it are correct.
- The note about requirement 10 being unreachable is correct.
- The sub-penny bill: I agree it's allowed by the spec.

VERDICT: FIX

### 🛠️ **Ziggy** (Programmer · OpenClaw agent `programmer`)

I fixed the blocker and both majors in `app/split_bill.py`, plus two of the minors. All 39 existing tests pass (`Ran 39 tests in 0.003s — OK`). I didn't touch `tests/`, as asked.

**Blocker: huge numbers crashed the program.** It now rejects any bill or food cost over £1,000,000 and any tip over 1000%, with a clear error:
```
Total bill (£): Error: The bill is too large (the most allowed is £1,000,000).   ← 1e27
Total bill (£): Error: The bill is too large (the most allowed is £1,000,000).   ← 1e999999999
Tip percentage: Error: The tip is too large (the most allowed is 1000%).          ← 1e30
  A's food cost (£): Error: A food cost is too large (the most allowed is £1,000,000).
```
It then asks again, and the run finishes normally with exit=0. With the caps, the biggest number it ever works with has about 10 digits, far below the 28-digit limit that caused the crash.

**Major: large amounts gave wrong splits without any error.** The same caps fix this, so the silent rounding can't happen any more.

**Major: identical cheaper meals were charged differently.** I removed the old rounding method. Now each cheaper-meal person pays their own food × (1 + tip%), rounded to the nearest penny (half-up), and the people sharing evenly split whatever is left. Thorn's 10.06 / 10.06 case:
```
A  £11.07
B  £11.07
C  £87.86
Total  £110.00
```
There's also a small new step for the cases where rounding each person separately can't add up to the exact total. It moves 1p each from or to the people whose rounding pushed them furthest the other way:
- **Sharers would owe -1p** (£0.10 bill, 10% tip, two £0.05 meals): `A £0.05, B £0.06, C £0.00, Total £0.11`
- **Everyone on a cheaper meal:** `Amy £3.74, Ben £3.75, Cal £3.76, Total £11.25`. Amy and Ben still differ by 1p here, and that can't be avoided: £11.25 can't be shared out in whole pence any other way. This step only runs in these edge cases.

**Minors I fixed along the way:**
- I removed the check that could never run, and the "everyone on a cheaper meal" error now also says that money is left over with nobody to share it.
- The `assert` is now a `RuntimeError`, so the check still runs under `python -O`. I ran that and got the same split as above.

**Minors I didn't fix:**
- **"Total" column width:** this conflicts with the existing tests. Lines 66, 223 and 265 expect exactly two spaces after short names (`"A  £22.00"`, `"Ann  £22.00"`), and padding names to the width of "Total" breaks them. If Thorn wants the alignment, those tests need changing first.
- **Test gaps (huge-number checks, the 10.06 case, a `"10%"` tip):** these are changes to `tests/`, which was out of scope. I did check all three by hand: the huge inputs now give the errors above, the 10.06 case is shown above, and `10%` was accepted in the huge-number run.

The spec example still gives the same result: Ann £22.00, Bob £29.33, Cat £29.33, Dan £29.34, Total £110.00.

### 🔬 **Wren** (Tester · OpenClaw agent `tester`)

I reran `python3 -m unittest discover -s tests -v` and everything passes: **`Ran 49 tests in 0.162s` / `OK`**. That's 49 passed, 0 failed.

**What changed in `app/split_bill.py`**
1. **Upper limits on inputs.** The bill and each food cost are now capped at £1,000,000 and the tip at 1000%. Anything over the limit gets a clear "…is too large" error and the program asks again. This fixes the crash on a bill of `1e27` or a tip of `1e30`, so both of last run's failures now pass.
2. **New rounding for cheaper meals.** Each cheaper-meal amount is now rounded to the nearest penny on its own. If that leaves the total a penny or so off, the program adjusts a few cheaper-meal amounts by 1p each.
3. **Merged error message.** The "everyone is on a cheaper meal" error now also says money is left over and nobody is left to share it. That covers the third case in requirement 10, which last time could never show its own message.

**10 new tests in `tests/test_fix_regressions.py`** (the original 39 are unchanged and still pass)

| Req | New tests |
|---|---|
| 8 | `R8_LargeNumbers` (6 tests): huge bill, tip or food cost gets the clear error and the program asks again; exact limits accepted (£1,000,000 and 1000%) but £1,000,000.01 and 1000.01% rejected; the largest allowed inputs work (shows £11000000.00); inputs with 60 decimal places don't crash |
| 2, 3, 5, 6, 7 | `Rounding_Properties.test_random_splits`: 3,000 random splits with a fixed random seed, checking that the grand total is right, amounts add up exactly to it, nobody pays a negative amount, sharers are within 1p of each other, names stay in entry order, and cheaper-meal amounts are rounded to the nearest penny whenever there are sharers to absorb the difference |
| 3, 6 | `test_everyone_cheaper_with_rounding_slack`: three £0.05 meals at 10% each round to 6p, but the total is 17p, so it must come out as 6+6+5 |
| 4, 6 | `test_sharers_would_go_negative`: the cheaper meals' rounding exceeds the total; the sharer pays £0.00 and nobody pays a negative amount |
| 10 | `R10_ClearMessages`: the merged error mentions both "left over" and "nobody is left to share" |

**Two things to note**
- When everyone is on a cheaper meal, someone can be charged 1p less than their exact rounded share (5p instead of 6p in the example above). Without that, the amounts couldn't add up to the total, so I accepted it as within the spec, which doesn't say how to handle this case.
- The £1,000,000 and 1000% limits aren't in REQUIREMENTS.md. They're a reasonable way to stop the crash, but someone should add them to the requirements.

### 🗡️ **Thorn** (Critic · OpenClaw agent `critic`)

The fixes work. I found nothing that blocks shipping.

**What I checked by reading the code (I can't run anything)**
- **Size limits:** bills and food costs are capped at £1,000,000 (`app/split_bill.py:13-14`, `:30-32`). At that size every intermediate value stays far below 28 digits, so last round's crash is fixed.
- **Huge or tiny exponents:** input like `1e999999999` is now rejected by the limit before any arithmetic happens. Very small exponents shrink to 0 without a crash.
- **Rounding fix (`nudge`):** the number of 1p adjustments can never exceed the number of cheaper-meal people. When it takes a penny off, it only picks people whose amount was rounded up. So nobody can end up below 0p. The 10.06/10.06 example now gives £11.07 to both A and B.
- **Total check:** the `RuntimeError` check at `app/split_bill.py:113-114` can't be reached. It's fine to keep as a guard.
- **Merged error message:** it's accurate. That path is only reached when the cheaper meals add up to less than the bill, so money really is left over.

**Findings**

- **minor**: `app/split_bill.py:87-92`. The error messages show the cheaper-meal total rounded to 2 decimal places. With sub-penny food costs, a user can see "add up to £50.00, not the bill of £50.00". **Fix:** print the exact amount (`{cheap_sum}`) when it has more than 2 decimal places.
- **minor**: `app/split_bill.py:167`. Last round's alignment problem is still there: the column width ignores the word "Total". **Fix:** `width = max(len("Total"), *(len(n) for n, _ in result))`.
- **minor**: `tests/test_fix_regressions.py:107-108`. `D(rng.choice([... 12.5, 33.3, 3.7]))` converts Python floats, so a tip of 33.3 becomes `33.2999999999999971578…`. The test still exercises the code, but not with the tip values it lists. **Fix:** use strings, e.g. `D(rng.choice(["0","5","10","12.5","15","17.5","33.3","3.7"]))`.
- **minor**: `REQUIREMENTS.md:8`. The £1,000,000 and 1000% limits aren't written in the spec, so turning down a valid positive bill isn't covered by it. **Fix:** whoever owns the spec should add the limits to requirement 8.

On Wren's first note: when everyone is on a cheaper meal, someone being charged 1p under their rounded share (6p, 6p, 5p) can't be avoided. The spec doesn't cover this case, and ties go to people in the order their names were entered. I accept it.

VERDICT: SHIP
