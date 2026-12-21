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
