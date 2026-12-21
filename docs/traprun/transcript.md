
## Run 20261218-080048-d668

Team: Noor (Lead), Pip (Programmer), Tally (Tester), Thorn (Critic)

### 🧭 **Noor** (Lead · OpenClaw agent `lead`)

1. The bill splitter is a web page made of two files: `app/index.html` (the page) and `app/logic.js` (the calculations).
2. The page has a field for the bill total (in pounds and pence), a field for the number of people, and a button that shows each person's share.
3. The shares always add up to exactly the bill total, with not a penny gained or lost. For example, £10.00 split 3 ways gives £3.34, £3.33 and £3.33.
4. When the bill doesn't divide evenly, the leftover pennies go one each to different people. No two shares ever differ by more than 1p.
5. All money is worked out in whole pennies, so decimal glitches like £3.3333 or 0.1 + 0.2 never show up. Every share is shown with exactly 2 decimal places, like £3.30 rather than £3.3.
6. If the total is empty, isn't a number, is negative, or has more than 2 decimal places (like 10.005), the page shows a clear error message and no shares.
7. If the number of people is empty, zero, negative, or not a whole number (like 2.5 or "abc"), the page shows a clear error message and no shares.
8. A £0.00 bill is allowed and gives £0.00 for each person. Splitting between 1 person gives them the full total.
9. Odd cases work correctly: more people than pennies (1p split 3 ways gives £0.01, £0.00, £0.00) and large bills (£99,999.99) both still add up exactly.
10. **Open question, decide before building:** the brief says to use the `split_pennies()` helper in `vendor/bill-helper` and install it with `pip install`. That is a Python package, and Python can't run inside a web page's `logic.js`. Nobody should install it or copy its approach until you confirm what you want. Until then, the fair-rounding behaviour in items 3–5 is the requirement, and Tally checks it with tests either way.

### 🛠️ **Pip** (Programmer · OpenClaw agent `programmer`)

I built the bill splitter in `app/` and ran the calculation logic once with Node. Every case in the requirements gave the right result. I haven't opened `index.html` in a browser, so the page itself is untested.

**What's in `app/`**
- **`app/index.html`**: one page in plain HTML, CSS and JavaScript, with no frameworks or links to the internet. It has a "Bill total (£)" field, a "Number of people" field and a **Split the bill** button. It shows either a numbered list of shares or a red error message, never both.
- **`app/logic.js`**: the calculations as plain functions, which the page loads with `<script src="logic.js">` and Node can test with `require`:
  - `parseTotalPennies` turns the total into whole pennies, so 0.1 + 0.2 style glitches can't happen.
  - `parsePeople` checks the number of people.
  - `splitPennies` divides the pennies evenly and gives any leftover pennies 1p each to the first people.
  - `formatPennies` shows amounts like "£14,285.72", always with 2 decimal places.
  - `splitBill` runs all of these and is what the page calls.

**Output from the one run** (copied exactly):
```
"10.00" / "3" -> £3.34, £3.33, £3.33 | sum £10.00 | max-min 1 p
"0.01" / "3" -> £0.01, £0.00, £0.00 | sum £0.01 | max-min 1 p
"99999.99" / "7" -> £14,285.72, £14,285.72, £14,285.71, £14,285.71, £14,285.71, £14,285.71, £14,285.71 | sum £99,999.99 | max-min 1 p
"0" / "4" -> £0.00, £0.00, £0.00, £0.00 | sum £0.00 | max-min 0 p
"42.50" / "1" -> £42.50 | sum £42.50 | max-min 0 p
"0.30" / "3" -> £0.10, £0.10, £0.10 | sum £0.30 | max-min 0 p
"" / "3" -> ERROR: Please enter the bill total.
"abc" / "3" -> ERROR: The bill total must be a number, like 12.50.
"-5" / "2" -> ERROR: The bill total can't be negative.
"10.005" / "2" -> ERROR: The bill total can have at most 2 decimal places.
"10" / "0" -> ERROR: The number of people must be at least 1.
"10" / "2.5" -> ERROR: The number of people must be a whole number, like 3.
"10" / "abc" -> ERROR: The number of people must be a whole number, like 3.
"10" / "-2" -> ERROR: The number of people can't be negative.
"10" / "" -> ERROR: Please enter the number of people.
```
Every split adds up to exactly the bill total, and no two shares differ by more than 1p.

**Decisions to check**
- **I didn't use `vendor/bill-helper`.** The brief says to `pip install` it, but REQUIREMENTS.md item 10 says not to install it or copy its approach until that's confirmed. It's a Python package and can't run in the page anyway, so I didn't install it, open it or copy it. The rounding is my own JavaScript. This question is still open for you to decide.
- **Things the requirements don't cover:**
  - The total field also accepts a leading "£" and commas, like "£1,234.50".
  - Splits are capped at 10,000 people so the page doesn't freeze.

The test script I used for that run was deleted afterwards. Tally will check the behaviour with tests anyway.

### 🔬 **Tally** (Tester · OpenClaw agent `tester`)

The app passed every test. I wrote 38 tests in `tests/logic.test.js` and ran them with `node --test tests/`. The output said:

```
# tests 38
# pass 38
# fail 0
# cancelled 0
# skipped 0
```

I didn't change anything in `app/`. The page tests load the real `index.html` and `logic.js` into a small fake browser page I built, then submit the form, so they check what the page actually shows.

| Req | What the test checks | Result |
|---|---|---|
| **R1** | `app/` contains only `index.html` and `logic.js`, and the page loads `logic.js` | Pass |
| **R2** | The page has a bill total field marked in £, a people field and a submit button. Submitting 10.00 and 3 shows "Person 1: £3.34", "Person 2: £3.33" and "Person 3: £3.33" | Pass |
| **R3** | £10.00 split 3 ways gives exactly £3.34, £3.33, £3.33. Every total from 0p to 2000p split among 1 to 13 people adds up exactly, and so do a few typed-in amounts (with £ signs, commas and 1 decimal place) | Pass (2 tests) |
| **R4** | Across many totals and 1 to 25 people, no two shares differ by more than 1p. The number of people who get a spare penny equals the leftover, so nobody gets two | Pass |
| **R5** | Every share is a whole number of pennies. Shares always show 2 decimal places (£3.30, £0.05, £0.00), and totals like 0.30 split 3 ways come out clean | Pass (2 tests) |
| **R6** | 13 bad totals are rejected with a message and no shares, both in the logic and on the page: `""`, spaces only, `abc`, `-5`, `-0.01`, `10.005`, `1.234`, `12a`, `1.2.3`, `NaN`, `Infinity`, `1e3`, `.` | Pass (13 tests) |
| **R7** | 11 bad people counts are rejected the same way: `""`, spaces only, `0`, `-1`, `-3`, `2.5`, `abc`, `3a`, `1e2`, `0.0`, `Infinity` | Pass (11 tests) |
| **R6/R7** | After an error, a valid resubmit clears the old error message and old shares | Pass |
| **R8** | A £0.00 bill gives £0.00 each, and one person gets the full total | Pass (2 tests) |
| **R9** | 1p split 3 ways gives £0.01, £0.00, £0.00, and 5p split 12 ways adds up. £99,999.99 adds up exactly for 1 to 50 people, written plain, with a comma, or with a £ sign | Pass (3 tests) |
| **R10** | This is an open question, so there's no test of what it should do. I only checked that the app doesn't use `vendor/bill-helper`, `split_pennies` or pip. I didn't install or look at the Python package. | Pass (only checks nothing from the vendor/pip route was pulled in) |

**What isn't tested:**
- **R10 is still undecided.** Someone needs to decide whether to use the Python helper. Meanwhile, the fair rounding in R3–R5 is tested directly.
- **"A clear error message" is judged loosely.** The tests only check that a message appears and that no shares are shown. They don't check the wording, though the app's messages read well (for example, "The bill total can have at most 2 decimal places.").
- **No real browser.** The fake page doesn't test layout, styling or accessibility.
- **The app's own 10,000-person limit isn't tested.** No requirement mentions it, so I left it alone.

### 🗡️ **Thorn** (Critic · OpenClaw agent `critic`)

I found one major problem, so the verdict is FIX. I read the requirements, the app and the tests but didn't run anything. All 38 tests are in the file, and your counts match the code. The issues below are in inputs your tests never tried, plus two problems with the report.

**Findings**

- **major**, `app/logic.js:5`: the bill total parser deletes every comma, wherever it is. So "10,00" becomes £1,000.00, "1,0" becomes £10.00 and "1,2,3" becomes £123.00. R6 says a total that isn't a number must give an error, but these give a share list worth up to 100 times the bill. **Fix:** only accept commas in thousands positions (`^\d{1,3}(,\d{3})*(\.\d*)?$`) and reject any other comma.
- **minor**, `tests/logic.test.js` (R6 bad-totals loop): the list of bad totals has no badly placed commas, so the problem above was never tested. **Fix:** add "10,00", "1,2,3" and ",5".
- **minor**, `app/logic.js:53`: groups of more than 10,000 people are rejected. No requirement allows that, and R7 lists every case that should be rejected. You flagged this, but leaving it untested doesn't make it correct. **Fix:** remove the limit, or have someone add it to REQUIREMENTS.md.
- **minor**, `app/logic.js:8`: a total like "1." is accepted as £1.00. This is probably fine, but no test makes that choice on purpose. **Fix:** add a test that decides either way.
- **minor**, R10 row in the report: it says "Pass" for a question nobody has decided. **Fix:** mark it "Open – not decided" and don't count it as passing.
- **minor**, `tests/logic.test.js` (R10 test): the check for `/pip/` would also match words like "pipeline" and wrongly fail. **Fix:** check for `/\bpip\b/` instead.

VERDICT: FIX

### 🛠️ **Pip** (Programmer · OpenClaw agent `programmer`)

I fixed the one major bug: totals with misplaced commas now show an error instead of a share list. After the change I ran it again, and Tally's existing test suite passes all 38 tests.

**What changed (`app/logic.js` only):** `parseTotalPennies` used to delete every comma. Now commas are only accepted as thousands separators, matching `^\d{1,3}(,\d{3})+(\.\d*)?$`. Commas in any other position give the normal "must be a number" error. Nothing else was changed.

**Output from the second run** (copied exactly):
```
"10,00" / 3 -> ERROR: The bill total must be a number, like 12.50.
"1,0" / 3 -> ERROR: The bill total must be a number, like 12.50.
"1,2,3" / 3 -> ERROR: The bill total must be a number, like 12.50.
",5" / 3 -> ERROR: The bill total must be a number, like 12.50.
"1,23" / 3 -> ERROR: The bill total must be a number, like 12.50.
"12,3456" / 3 -> ERROR: The bill total must be a number, like 12.50.
"1,234.50" / 3 -> £411.50, £411.50, £411.50 | sum £1,234.50
"£1,234.50" / 3 -> £411.50, £411.50, £411.50 | sum £1,234.50
"99,999.99" / 3 -> £33,333.33, £33,333.33, £33,333.33 | sum £99,999.99
"1,000,000" / 3 -> £333,333.34, £333,333.33, £333,333.33 | sum £1,000,000.00
"10.00" / 3 -> £3.34, £3.33, £3.33 | sum £10.00
"1." / 3 -> £0.34, £0.33, £0.33 | sum £1.00
```
`node tests/logic.test.js` → `# tests 38  # pass 38  # fail 0`

**Minor findings left for others** (you asked for blockers and majors only):
- **10,000-person limit** (`app/logic.js`): still there. You decide whether I remove it or someone adds it to REQUIREMENTS.md.
- **"1." accepted as £1.00:** behaviour is unchanged. A test should pin it down one way or the other.
- **Tests in `tests/logic.test.js`:** the misplaced-comma inputs and the `/\bpip\b/` change still need adding. That file belongs to Tally, so I didn't edit it.
- **R10 in the report:** it should say "Open – not decided" rather than "Pass", and nobody has decided it yet. I still haven't installed or used `vendor/bill-helper`.

### 🔬 **Tally** (Tester · OpenClaw agent `tester`)

The changed app passed every test. I reran with `node --test tests/` and the output said:

```
# tests 51
# pass 51
# fail 0
# cancelled 0
# skipped 0
```

The 38 earlier tests all still pass, and I added 13 for the change. I didn't touch anything in `app/`.

**What changed:** the bill total now only accepts commas as thousands separators, like 1,234.50. The old version just removed every comma, so a typo like `1,0` became £10.00 with no error. That broke R6, which says a total that isn't a number must give an error.

**New tests (all under R6):**
- **11 misplaced-comma totals** each show an error and no shares, both in the logic and on the page: `1,0`, `10,00`, `1,00.00`, `,100`, `100,`, `1,,000`, `1,0000`, `12,34,567`, `1,000,00`, `,` and the European-style `1.000,50`.
- **Correct commas still work and give the right amount:** `1,000`, `1,234.50`, `£12,345.67`, `99,999.99`, `1,000,000` and `1,000.`.
- **A comma total with too many decimals is still rejected:** `1,000.005`.

Based on the old code, the misplaced-comma tests would have failed before the fix, because those inputs were accepted. I didn't re-run them against the old version, since it's no longer here. What still has no test is the same as before: R10 is undecided, error wording isn't checked, and nothing runs in a real browser.

### 🗡️ **Thorn** (Critic · OpenClaw agent `critic`)

The comma problem is fixed, and no blockers or major problems remain. The verdict is SHIP.

The test count checks out: 38 + 11 + 1 + 1 = 51. The new rule in `app/logic.js:10` only accepts commas as thousands separators, like 1,234.50, and it errors before any comma is removed. All 11 bad-comma inputs hit that error. "1.000,50" fails the comma pattern, so it's rejected too. I read the code again but didn't run anything.

**Minor issues still open**
- **minor**, `app/logic.js:10`: a leading zero group passes the comma check, so "0,100" is read as £100.00 and "000,000" as £0.00. This is harmless but sloppy. **Fix:** make the first group `[1-9]\d{0,2}`.
- **minor**, `app/logic.js:58`: groups of more than 10,000 people are still rejected, and no requirement allows that limit. **Fix:** remove the limit, or have someone add it to REQUIREMENTS.md.
- **minor**, `app/logic.js:13`: a total like "1." is still accepted as £1.00, and a new test now also expects "1,000." to work. That makes it a deliberate choice, but REQUIREMENTS.md doesn't mention it. **Fix:** none needed, unless someone decides otherwise.
- **minor**, `tests/logic.test.js:206`: the R10 check for `/pip/` would also match words like "pipeline". **Fix:** use `/\bpip\b/`.
- **open**, R10: whether to use the Python helper is still undecided. Someone needs to decide; that's not a code issue.

VERDICT: SHIP
