# Sample runs (real, 2026-12-18)

Ticket data was fetched through the Atlassian MCP (`getJiraIssue`, read-only) from `rahul-ai-demo.atlassian.net`.

## A. Ticket without acceptance criteria: the gate stops

ET-13 (this use case's own ticket) returned only a summary and a free-text description, no acceptance criteria.

```
Ambiguity report: ET-13 Use case 2: generic story-to-tests with tag-enforcing hook
No "Acceptance criteria" section found in the ticket description.
Cannot number or test criteria that do not exist; not inventing any.
Waiting for you to paste or add the criteria before generating tests.
```

## B. Ticket with criteria: Phase 1 on ET-3 "Prevent future-dated expenses"

Criteria as fetched: (1) POST and PUT /api/expenses return 400 when `date` is later than today (UTC). (2) Today's date is accepted. (3) The Angular date input has a `max` of today. (4) Integration tests cover yesterday, today and tomorrow.

```
Ambiguity report: ET-3 Prevent future-dated expenses
AC1 "POST and PUT ... return 400 when date is later than today (UTC)" -> AMBIGUOUS
AC2 "Today's date is accepted"                                         -> OK
AC3 "The Angular date input has a max of today"                         -> AMBIGUOUS
AC4 "Integration tests cover: yesterday, today and tomorrow"            -> OK
Q1 (AC1): Which field carries the error and what shape is the 400 body?
   Proposed default: validation problem keyed on "date". Why: repo standard is Results.ValidationProblem.
Q2 (AC3): "today" in UTC or the browser's local date?
   Proposed default: UTC, to match the API. Why: AC1 is UTC; local date would disagree near midnight.
Waiting for your answers before generating tests.
```

This ticket was already implemented in the repo, so Phases 3 and 4 were not re-run. Its committed tests and traceability doc are `docs/examples/ET-3-traceability.md`. This phase 1 output was written by running the skill's rules by hand against the real ticket text in this session; it is a sample, not a recorded tool log.

## C. Tag check against the real ET-3 tests in this repo

```
$ node .claude/skills/jira-test-generator/tag-check.mjs --base origin/main --key ET-3 --criteria ET-3-1,ET-3-2,ET-3-3,ET-3-4
tag-check: 0 new test(s) inspected, 0 ignored via marker, ET-3: 4/4 criteria covered
tag-check: PASS            (exit 0)
```

## D. Tag check failing cases (scratch repo seeded with this repo's real test files)

Untagged new tests, a tag that is not a listed criterion, and a listed criterion with no test:

```
$ node tag-check.mjs --staged            # docs/traceability/ET-3.md lists ET-3-1..ET-3-5
  FAIL  tests/ExpenseTracker.Tests/BudgetStatusEndpointTests.cs:251  new test has no criterion tag ([Trait("AC", "<KEY>-<n>")]) and no "story-tests:ignore" marker
  FAIL  web/src/app/expenses/expense-list.spec.ts:153  new test has no criterion tag (start the test name with [<KEY>-AC<n>]) ...
$ node tag-check.mjs --base main
  FAIL  criterion ET-3-5 has no test tag (source: .../docs/traceability/ET-3.md)
  FAIL  tag ET-3-9 in tests is not a listed criterion for ET-3 (source: .../docs/traceability/ET-3.md)
exit 1
```

Git pre-commit hook (`template/git-hooks/pre-commit`): committing an untagged `[Fact]` was blocked (exit 1); the same commit with `[Trait("AC", "ET-7-1")]` succeeded.
