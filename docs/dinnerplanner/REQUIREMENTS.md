1. **Files and look:** The app is just `app/index.html` and `app/logic.js`. It uses no images and no outside files (no web fonts, no links to other sites). It uses Christmas colours (red, green, gold or white) and works when you open it straight from the folder. The scheduling code sits in `logic.js` as functions that can be tested without the page.
2. **Inputs:** You can enter a serving time (24-hour, HH:MM) and add any number of dishes. Each dish has a name, cooking minutes, resting minutes, and a choice of **Oven** (which then needs a temperature in °C) or **Hob**. Pressing **Make schedule** builds the plan.
3. **Working backwards:** With no clashes, each dish goes in at *serving time − rest − cook* and comes out at *serving time − rest*. For example, if you serve at 15:00 and the turkey cooks 210 min and rests 50 min, it goes in at 10:40 and comes out at 14:10. Every dish finishes resting exactly at serving time.
4. **Schedule list:** The output is one list in time order. Each line has an HH:MM time and an action, such as "Put Turkey in oven (180 °C)", "Put Sprouts on hob", "Take Turkey out" or "Serve". When two steps share a time, they stay in the order the dishes were added. All times are whole minutes.
5. **Oven rules:** No more than 2 dishes are in the oven at once, one per shelf. Two oven dishes can only overlap if their temperatures differ by **20 °C or less** (180 and 200 is fine, 180 and 201 is not). If one dish comes out at the same minute another goes in, that does not count as overlapping.
6. **Hob rules:** No more than 4 dishes are on the hob at once, and the same "out at the same minute as in" rule applies.
7. **Fixing clashes:** If dishes would break rule 5 or 6, the planner moves one dish earlier until it fits. That dish then rests longer, and the schedule says so, for example "Cover Roast Potatoes with foil: rests 35 min longer". Every dish is still ready at serving time.
8. **When nothing fits:** If the plan can't fit, the page shows a clear error that names the dishes that clash, and no schedule is shown. "Can't fit" means a dish would have to start before 00:00 on serving day. The brief doesn't say this, so it's my suggestion for Thorn to check. One case this covers: a 25-hour cook can never fit.
9. **Checking input:** Each of these shows a clear message that names the problem and the dish, and no schedule is made:
   - no serving time
   - no dishes at all
   - a blank name, including one that is only spaces
   - cooking time that is blank, zero, negative, not a number or not a whole number
   - resting time that is negative, not a number or not a whole number
   - an oven dish with a missing, zero or negative temperature
   
   Open question for you: the brief says zero times are errors, but some dishes (like peas) don't rest. I've assumed 0 resting minutes is allowed.
10. **Checking the results:** For any schedule the planner makes, a test can confirm all of this: every dish is put in and taken out, none goes in before 00:00, the oven never has more than 2 dishes or a temperature gap over 20 °C, the hob never has more than 4, and every dish finishes resting at serving time.
