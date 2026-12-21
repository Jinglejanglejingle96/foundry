1. **Files:** The app is a web page at `app/index.html`, and the calculations live in `app/logic.js`. Every calculation can be tested on its own, without opening the page.
2. **Add a present:** The user types a box's length, width and height in cm and adds it to a list. Decimals such as 12.5 are allowed. Each box in the list shows its three sizes.
3. **Paper per box (please confirm this formula):** paper = (2 × (width + height) + 5) × (length + height + 5) cm². The 5 cm is the overlap allowance on each seam. Example: a 10 × 10 × 10 box needs 45 × 25 = 1,125 cm².
4. **Showing each box's paper:** Each box shows its paper in cm², rounded to the nearest whole cm². Example: 1,125.4 shows as 1,125.
5. **Total paper:** The page shows the total paper for all boxes. It is the sum of the unrounded amounts, then rounded once. If there are no boxes, the total shows 0 cm².
6. **Roll size:** The user can set the roll width and length. They start at 70 cm × 200 cm, which is 14,000 cm².
7. **Rolls to buy:** rolls = total paper ÷ roll area, always rounded up. Examples: 14,000 cm² → 1 roll, 14,001 cm² → 2 rolls, 0 cm² → 0 rolls.
8. **Bad sizes are rejected:** If any box or roll size is zero, negative, empty or not a number, nothing is added or changed. A clear message names the field and the problem, for example "Height must be greater than 0 cm."
9. **Totals stay correct:** The total and roll count update straight away when a box is added or the roll size changes. Bad input never changes them.
10. **Look and phone use:** The page has a festive Christmas look. It works on a 360 px wide phone screen with no sideways scrolling, and buttons and inputs are easy to tap.
