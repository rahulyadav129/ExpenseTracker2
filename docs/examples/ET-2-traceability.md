# ET-2 traceability: acceptance criteria to tests

Produced with the `jira-test-generator` workflow. Ticket: [ET-2](https://rahul-ai-demo.atlassian.net/browse/ET-2), "Warn when a category exceeds its monthly budget".

## Decisions (answers to the ambiguity report)

All ten proposed defaults were accepted.

| ID | Decision |
|---|---|
| D1 | `remaining` is negative when over budget (`budget - spent`). |
| D2 | `spent` is the sum of the category's expenses dated in the requested calendar month, first to last day inclusive. |
| D3 | A missing `month` returns 400. |
| D4 | A malformed `month` (`2026-13`, `2026-1`, `abc`, `2026-03-01`) returns 400. |
| D5 | An unknown category id returns 404. |
| D6 | Spending exactly equal to the budget is not over budget (`spent > budget`). |
| D7 | With no budget, `spent` is the real total, `budget` and `remaining` are null, `isOverBudget` is false. |
| D8 | The page uses the current month, makes one request to the batch endpoint `GET /api/categories/budget-status?month=` (ET-9; it returns only categories that have a budget), and shows a badge with text "Over budget" and CSS class `over-budget`. The red shade is checked manually. |
| D9 | "Uses decimal" is tested on the response type and with exact arithmetic (0.10 + 0.20 = 0.30). |
| D10 | Extra cases: other months and categories excluded, first and last day included, a budget of 0. |

## Traceability

| Criterion | Decisions | Tests | Result |
|---|---|---|---|
| AC1 endpoint returns `budget`, `spent`, `remaining`, `isOverBudget` | D1-D6, D10 | `UnderBudget_ReturnsBudgetSpentAndRemaining`, `ExactlyAtBudget_IsNotOverBudget`, `OverBudget_ReturnsNegativeRemaining`, `CountsOnlyRequestedCalendarMonthIncludingFirstAndLastDay`, `IgnoresExpensesOfOtherCategories`, `ZeroBudgetWithSpending_IsOverBudget`, `WithoutMonth_ReturnsBadRequest`, `WithMalformedMonth_ReturnsBadRequest` (4 cases), `UnknownCategory_ReturnsNotFound` | 12 passed |
| AC2 no budget returns 200, `budget: null`, `isOverBudget: false` | D7 | `WithoutMonthlyBudget_ReturnsNullBudgetAndIsNotOverBudget` | 1 passed |
| AC3 money values use `decimal` | D9 | `BudgetStatusResponse_MoneyPropertiesAreDecimal`, `SumsMoneyWithoutBinaryRoundingError` | 2 passed |
| AC4 page shows a red "Over budget" badge | D8 | `[ET-2-AC4]` x4 in `category-list.spec.ts` (badge when over, none when under, none without budget, one request for `yyyy-MM`); a fifth spec covers the failed-load message (ET-9) | 5 passed; colour not asserted (manual check) |
| AC5 tests cover under, at, over, no budget | D6, D7 | The first three AC1 tests are also tagged `ET-2-5`; the no-budget case is the AC2 test | 3 passed (+1 under AC2) |

Uncovered criteria: none. Not automated: the visual shade of "red".

## Honest notes

- The tests were written and committed **before** the implementation. On that commit all 15 backend cases failed. Two of the four Angular specs ("no badge when under budget", "no request for a category without a budget") passed vacuously, because nothing existed yet. They guard against over-building, not against missing features.
- The unknown-category test first asks for a real category (expects 200) so that its 404 cannot be a missing-route 404.
- After implementation: 32 backend tests (17 existing + 15 new) and 10 Angular tests pass.
- ET-9 follow-up: the page now uses the batch endpoint instead of one request per category, `month=9999-12` no longer overflows, and 6 backend tests were added (38 backend, 11 Angular in total).
- Per-criterion runs: `dotnet test --filter "AC=ET-2-1"` and the same for `2`, `3`, `5`.
