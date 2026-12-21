1. **Files:** The app is a small web page in `app/` made of exactly two files, `index.html` and `logic.js`. It works offline, with no images and no external files (no CDNs, fonts or stylesheets from the web).
2. **Input:** The page has a multi-line text box where names are typed one per line, plus a button that runs the draw.
3. **Blank lines:** Empty lines and lines with only spaces are ignored. Spaces at the start and end of each name are removed before the name is used.
4. **Too few people:** If fewer than 3 valid names remain, no draw happens and a clear error message is shown (e.g. "Please enter at least 3 people").
5. **Duplicates:** If any name appears more than once, no draw happens and a clear error names the duplicate. Edge case to agree on: we suggest "Anna" and "anna " count as the same person (case and extra spaces ignored).
6. **No self-draw:** Nobody is ever matched with themselves.
7. **One gift each way:** Every participant gives exactly one gift and receives exactly one gift. The number of pairs shown equals the number of people, and each name appears once as a giver and once as a receiver.
8. **Random each time:** Each press of the button makes a new random draw. Over many runs with the same names, different results show up, and every draw still follows rules 6–7. With exactly 3 people only two valid draws exist, so repeats will happen there.
9. **Results and errors:** Results are shown clearly on the page as "Giver → Receiver", one pair per line. Each new draw or error replaces the previous output. Names are shown as plain text, so typing something like `<b>` shows those characters instead of changing the page.
10. **Festive look:** The page uses Christmas colours (red, green, white/gold), done only with CSS inside `index.html`, and stays readable with good contrast.
