# Example output: `jira-test-generator`, Phase 1, ticket ET-2

This is what the skill produced when run on ET-2 ("Warn when a category exceeds its monthly budget"). It stops here until the questions are answered; no test was generated.

```
Ambiguity report: ET-2 Warn when a category exceeds its monthly budget

AC1 "GET /api/categories/{id}/budget-status?month=yyyy-MM returns budget, spent, remaining and isOverBudget."  -> AMBIGUOUS
AC2 "Categories with no monthlyBudget return 200 with budget: null and isOverBudget: false."                  -> AMBIGUOUS
AC3 "Money values use decimal."                                                                               -> AMBIGUOUS (hard to test as written)
AC4 "The Angular categories page shows a red "Over budget" badge for categories over budget."                 -> AMBIGUOUS
AC5 "Integration tests cover: under budget, exactly at budget, over budget, and no budget set."               -> AMBIGUOUS

Questions
Q1 (AC1) What is `remaining` when spending is over budget: negative, or 0?
   Proposed default: negative (budget - spent). Why: keeps the overage amount available to the UI.
Q2 (AC1) What counts as `spent`?
   Proposed default: sum of the category's expenses whose Date falls in the calendar month `month`, first to last day inclusive. Why: the criterion says "monthly" and expenses carry a DateOnly.
Q3 (AC1) What if `month` is missing?
   Proposed default: 400 (required). Why: defaulting to "this month" makes tests depend on today's date.
Q4 (AC1) What if `month` is malformed (2026-13, 2026-1, abc)?
   Proposed default: 400 with a validation problem on `month`. Why: CLAUDE.md validation convention.
Q5 (AC1) What if the category id does not exist?
   Proposed default: 404. Why: CLAUDE.md ("missing returns 404").
Q6 (AC1, AC5) Is spending exactly equal to the budget "over budget"?
   Proposed default: no; isOverBudget = spent > budget. Why: the title says "exceeds"; AC4 says "over".
Q7 (AC2) With no budget, what are `spent` and `remaining`?
   Proposed default: spent is still the real total; remaining is null. Why: spent is useful, and there is nothing to subtract from.
Q8 (AC4) Which month does the page use, and how is "red" verified?
   Proposed default: current month, one status call per category that has a budget. The spec asserts a badge with text "Over budget" and CSS class `over-budget`; the colour itself is checked manually. Why: unit tests cannot judge colour.
Q9 (AC3) How is "uses decimal" tested?
   Proposed default: assert the response record's money properties are `decimal?`/`decimal`, and that 0.10 + 0.20 sums to exactly 0.30. Why: JSON text cannot show the C# type.
Q10 (AC5) May the suite also cover cases the criterion does not list?
   Proposed default: yes: expenses in other months and other categories are excluded, first and last day of the month are included, and a budget of 0.

Untestable by automation: the visual shade of "red" -> manual check or a visual regression tool.
Waiting for your answers before generating tests.
```

## Why this matters

Ten questions were found before a single line of test or product code existed. Each one is a place where two developers (or an AI) would have made different, silent assumptions.
