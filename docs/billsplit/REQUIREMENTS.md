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
