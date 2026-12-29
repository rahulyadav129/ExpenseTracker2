# Example output: `architecture-verification`

Ticket: [ET-11](https://rahul-ai-demo.atlassian.net/browse/ET-11). The skill was run twice against the decisions in `docs/decisions/`.

## Run 1: a real merged change (ET-2 budget status, merge `2385077`)

```
Verdict: READY
Change: 2385077^1..2385077 (8 files checked)
Decisions checked: ADR-001, ADR-002, ADR-003, ADR-004, ADR-005, ADR-006, ADR-007, ET-2 D1-D8

Deviations
- none

Conforms
- ADR-001: Dtos.cs:11 BudgetStatusResponse uses decimal? / decimal for all money.
- ADR-002: the route is added in Endpoints/CategoryEndpoints.cs:58; Program.cs is untouched.
- ADR-003: the endpoint returns BudgetStatusResponse (CategoryEndpoints.cs:83), not an entity.
- ADR-004: only api.service.ts:8 injects HttpClient; category-list.ts:14 injects ApiService.
- ADR-005: CategoryEndpoints.cs:74-80 sums amounts in memory, with the explanatory comment.
- ADR-006: CategoryEndpoints.cs:58 takes CancellationToken; reads use AsNoTracking (:66, :76) and ToListAsync(ct).
- ADR-007: bad month -> ValidationProblem (:62), unknown id -> NotFound (:69).

Not applicable
- ADR-008: no endpoint test files in this range's src diff (tests were added in an earlier commit).

Observations
- web/src/app/core/models.ts:19-21 declares money as number: allowed by ADR-001 (JSON has no decimal).

Not verified
- Runtime behaviour (build and tests not run; out of scope for this skill).
```

## Run 2: a seeded violation (temporary change, discarded)

A throw-away route was added to `CategoryEndpoints.cs` that sums a decimal column in SQL after casting to `double`, with no `CancellationToken` or `AsNoTracking()`:

```
Verdict: NOT READY
Change: working tree vs main (1 file checked)
Decisions checked: ADR-001, ADR-005, ADR-006, ADR-007

Deviations
- [Blocker] ADR-001 CategoryEndpoints.cs:65: money is cast to double ((double)e.Amount) -> keep decimal.
- [Blocker] ADR-005 CategoryEndpoints.cs:65: Sum runs over the Amount column inside an EF query -> select amounts with ToListAsync(ct) and sum in memory, with the SQLite comment.
- [Blocker] ADR-006 CategoryEndpoints.cs:65: the handler has no CancellationToken, calls the sync Sum, and has no AsNoTracking() -> add ct, use async EF methods and AsNoTracking().

Conforms
- ADR-002: the route is still inside MapCategoryEndpoints.

Not applicable
- ADR-004, ADR-008: no web/ or tests/ files changed.
```
