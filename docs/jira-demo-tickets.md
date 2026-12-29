# Demo Jira tickets (project key: ET)

Create these as **Story** issues. Paste the title into Summary and the rest into Description.

---

## ET-1: Filter expenses by date range

**As a** user, **I want** to filter my expense list by a start and end date, **so that** I can review a specific period.

**Acceptance criteria**
1. `GET /api/expenses` accepts optional `from` and `to` dates (inclusive, format `yyyy-MM-dd`).
2. If `from` is later than `to`, the API returns 400 with a validation message.
3. The Angular expense list has "From" and "To" date inputs and a "Clear" button.
4. The list total reflects only the filtered expenses.
5. Integration tests cover: only `from`, only `to`, both, and `from` > `to`.

---

## ET-2: Warn when a category exceeds its monthly budget

**As a** user, **I want** to see a warning when my spending in a category passes its monthly budget, **so that** I can control my spending.

**Acceptance criteria**
1. `GET /api/categories/{id}/budget-status?month=yyyy-MM` returns `budget`, `spent`, `remaining` and `isOverBudget`.
2. Categories with no `monthlyBudget` return 200 with `budget: null` and `isOverBudget: false`.
3. Money values use `decimal`.
4. The Angular categories page shows a red "Over budget" badge for categories over budget.
5. Integration tests cover: under budget, exactly at budget, over budget, and no budget set.

---

## ET-3: Prevent future-dated expenses

**As a** user, **I want** the app to reject expenses dated in the future, **so that** my records stay accurate.

**Acceptance criteria**
1. `POST` and `PUT /api/expenses` return 400 when `date` is later than today (UTC).
2. Today's date is accepted.
3. The Angular date input has a `max` of today.
4. Integration tests cover: yesterday, today and tomorrow.
