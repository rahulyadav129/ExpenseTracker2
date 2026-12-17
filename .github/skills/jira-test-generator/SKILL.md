---
name: jira-test-generator
description: Turns a Jira ticket's acceptance criteria into tests (xUnit integration tests, Angular specs) with a criterion-to-test traceability table. First checks the criteria for ambiguity and stops to ask. Use when the user asks to generate tests from a ticket, check whether acceptance criteria are testable, or build test coverage for a Jira key like ET-2.
---

# Jira Test Generator

Generate tests from a ticket's acceptance criteria, so that every criterion is provably covered. Never guess what a criterion means.

## Inputs
- Jira key from the user (or from the branch name `feature/<KEY>-...`). Fetch the ticket (summary, description, acceptance criteria) with the Atlassian MCP server configured in `.vscode/mcp.json`. If it is not connected, ask the user to paste the criteria. Do not invent them.
- Standards: `.github/copilot-instructions.md` and the scoped `.github/instructions/*.instructions.md` files.
- Existing test style: read `tests/ExpenseTracker.Tests/ApiFactory.cs` and one existing `*EndpointTests.cs`; for Angular, read `web/src/app/expenses/expense-list.spec.ts` if present.

## Phase 1: Understand and challenge (always runs first)
1. Number the acceptance criteria exactly as written (AC1, AC2, ...). Quote them; do not paraphrase.
2. For each criterion, check that it is testable. Flag it when any of these hold:
   - an outcome is unspecified (status code, exact value, sign, rounding, ordering);
   - an input is unspecified (format, missing, invalid, boundary, time zone or month window);
   - an error or not-found case is missing for an endpoint or lookup;
   - a term is subjective or undefined ("warning", "fast", "properly");
   - two criteria contradict each other, or a criterion cannot be verified by an automated test (say what it needs instead).
3. Output the **Ambiguity report** (format below). Every ambiguity gets a question and a proposed default, with the reason for it (existing code, the Copilot instruction files, or convention).
4. **STOP.** Do not generate any test file until the user answers. If there are no ambiguities, say so and continue. The user may reply "use your defaults"; then record the defaults as the agreed answers.

## Phase 2: Design
5. Restate the agreed answers as numbered decisions (D1, D2, ...).
6. For each criterion, list the test cases: the happy path, boundaries (below, at, above), invalid input, missing or not-found resources, and anything a decision (Dn) added. Skip nothing the criterion text names.

## Phase 3: Generate
7. Backend: xUnit integration tests in `tests/ExpenseTracker.Tests/`, using `ApiFactory` (in-memory SQLite) and the existing assertion style. Money is `decimal`. Never touch the real database file.
8. Frontend (only for criteria about the UI): Vitest specs that stub `ApiService`, in the same folder as the component.
9. Tag every test with its criterion so it can be run on its own:
   - C#: `[Trait("AC", "<KEY>-<n>")]` on each test (add more than one trait when a test covers several criteria).
   - TypeScript: put `[<KEY>-AC<n>]` at the start of the test name.
   Test names read `Method_Condition_ExpectedResult`.
10. Do not modify production code. If a test needs something that does not exist yet, the test is **expected red**: keep it strict, do not weaken it, and label it in the report.

## Phase 4: Verify and report
11. Run `dotnet test` (and `npx ng test --watch=false` from `web/` if specs were added) in the terminal. Run each criterion on its own with `dotnet test --filter "AC=<KEY>-<n>"` when reporting per-criterion results.
12. Output the **Traceability table** and the test results, exactly as they are. Tests that fail only because the feature is not implemented are reported as "expected red", with the missing piece named. Any other failure is a real problem: say so.

## Output formats
```
Ambiguity report: <KEY> <summary>
AC1 "<quoted criterion>"  -> OK | AMBIGUOUS
Questions
Q1 (AC<n>): <question>
   Proposed default: <answer>. Why: <reason>
Untestable by automation: <criterion> -> <what is needed instead>
Waiting for your answers before generating tests.
```
```
Traceability: <KEY>
| Criterion | Decision(s) | Tests | Result |
|---|---|---|---|
| AC1 <short text> | D1 | <test names> | green | expected red (<missing piece>) |
Uncovered criteria: <none | list with reason>
Test run: <commands and counts>
```

## Rules
- Never write a test that asserts behaviour the ticket does not state, unless a decision (Dn) records it.
- Never weaken or delete a test to make it pass; never assert a bug.
- Every criterion has at least one test, or appears under "Uncovered criteria" with a reason.
- Report results exactly as observed. If you could not run something, say so.
- Do not post to Jira, commit or push unless the user asks.
