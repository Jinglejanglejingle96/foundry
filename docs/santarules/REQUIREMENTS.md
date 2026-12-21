1. **Files and layout:** The app is two files, `app/index.html` and `app/logic.js`. The page has a names box (one name per line), a rules box (one rule per line), a "Draw" button and an area that shows the result. It works without loading any outside files, images or internet resources.
2. **Cleaning up names:** Spaces at the start and end of each name are removed, and blank lines are ignored. Names are compared ignoring capital letters, so "anna" and "Anna" count as the same person.
3. **Name errors:** If fewer than 3 names are left after cleanup, a clear error says so. If any name appears twice, a clear error names the duplicate. In both cases no draw is shown.
4. **Reading rules:** A line like `A and B` means A and B must not draw each other in either direction. A line like `X -> Y` means only that X must not give to Y. Extra spaces around names and symbols are allowed, and blank rule lines are ignored.
5. **Rule errors:** A clear error appears, and no draw is shown, if a rule:
   - doesn't match either format (for example `A or B`)
   - names someone who isn't in the list (the error names them)
   - names the same person twice (for example `A and A`)
6. **Basic draw rules:** Every person gives exactly one gift and receives exactly one gift, and nobody draws themselves. Tested over 1,000 draws for several groups, including groups of 3.
7. **Rules are followed:** No result ever breaks a rule. Pairs from `A and B` never give to each other, and `X -> Y` never appears. Tested over 1,000 draws with mixed rules.
8. **Fair and random:** Each press of the button makes a fresh random draw. Every valid draw has the same chance of being picked. For example, with 4 people and a few rules, list all the valid draws by hand, run about 10,000 draws, and check that each valid draw comes up about equally often (within normal chance).
9. **Impossible rules:** If no draw can fit the rules, a clear message says "no draw fits the rules" and no partial result is shown. Example: 3 people where `A and B` blocks everything. This must show up quickly (within about 1 second for up to 20 people) and must never freeze the page.
10. **Results and look:** The result shows one line per person, "Giver → Receiver", for everyone. Errors look clearly different from results. The page uses Christmas colours (red, green, white or gold) made only with styling, with no image files.
