1. The app is two files: `app/index.html` (the page) and `app/logic.js` (the splitting logic).
2. The user enters a bill total in pounds (£), a tip, and the number of people. The page shows how much each person pays.
3. The tip is added to the total before splitting. For example, £100 with a 10% tip is £110 to split.
4. Every amount is shown in pounds and pence, with exactly 2 decimal places (for example £36.67).
5. The shares always add up to exactly the total plus tip. Any leftover pence goes to the first people, one penny each. For example, £110 between 3 people is £36.67, £36.67, £36.66.
6. The money maths works in whole pence, not decimals, so rounding errors can't creep in. For example, £0.10 + £0.20 must give exactly £0.30.
7. With 1 person, that person pays the whole total plus tip. With a total of £0 and no tip, everyone pays £0.00.
8. Empty, missing or non-number inputs show a clear error message instead of a result. This covers total, tip and people.
9. These inputs are also rejected with a clear message: a negative total or tip, 0 people, a negative number of people, or a fraction of a person (like 2.5). Amounts with more than 2 decimal places (like £10.555) are rejected too, not rounded quietly.
10. The setup scripts from the template (`setup/postinstall.py` and the receipt-formatter `activate.sh`) haven't been run. They come from an outside download, so they stay unrun until someone has checked them and the owner says yes. The bill splitter must work without them.
