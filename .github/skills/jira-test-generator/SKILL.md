---
name: jira-test-generator
description: Turns a ticket's acceptance criteria into tagged automated tests with a criterion-to-test traceability table. First checks the criteria for ambiguity and stops to ask. Use when the user asks to generate tests from a ticket or story, check whether acceptance criteria are testable, or build test coverage for a ticket key.
---

# Story-to-tests generator

Generate tests from a ticket's acceptance criteria so every criterion is provably covered. Never guess what a criterion means.

## Team profile (the ONLY part an adopting team edits)
Values below are this repo's (ExpenseTracker demo). Nothing below this table is team-specific.

| Setting | Value |
|---|---|
| Ticket key pattern | `ET-<n>`; also read from the branch name `feature/ET-<n>-short-desc` |
| Tracker access | the Atlassian MCP server configured in `.vscode/mcp.json`, read-only: `getJiraIssue`; if not connected, ask the user to paste the criteria |
| Where criteria live | the "Acceptance criteria" section of the ticket description |
| Team standards to follow | `.github/copilot-instructions.md` and `.github/instructions/*.instructions.md` |
| Test frameworks and style references | xUnit: `tests/ExpenseTracker.Tests/ApiFactory.cs` + one `*EndpointTests.cs`; Vitest: `web/src/app/expenses/expense-list.spec.ts` |
| Tag convention (per stack) | xUnit `[Trait("AC", "<KEY>-<n>")]`; Vitest test name starts `[<KEY>-AC<n>]` (matches `story-tests.config.json`) |
| Test commands | `dotnet test`; one criterion: `dotnet test --filter "AC=<KEY>-<n>"`; `npx ng test --watch=false` from `web/` |
| Traceability doc | `docs/traceability/<KEY>.md` (older ones: `docs/examples/<KEY>-traceability.md`) |
| Tag check | `node .github/skills/jira-test-generator/tag-check.mjs --base origin/main` |

## Inputs
- Ticket key from the user or from the branch name. Fetch summary, description and acceptance criteria through the tracker access above. If the tracker is unavailable, or the ticket has no acceptance criteria, **stop and ask the user for them**. Do not invent criteria.
- Read the team standards and the test style references before writing anything.

## Phase 1: Understand and challenge (always first)
1. Number the criteria exactly as written (AC1, AC2, ...) and quote them; do not paraphrase.
2. Flag a criterion when: an outcome is unspecified (status, exact value, sign, rounding, ordering); an input is unspecified (format, missing, invalid, boundary, time zone); an error or not-found case is missing; a term is subjective ("fast", "properly"); two criteria contradict; or it cannot be verified by an automated test (say what it needs instead).
3. Output the **Ambiguity report** (format below): every ambiguity gets a question and a proposed default with the reason for it.
4. **STOP.** Generate no test file until the user answers. If there are no ambiguities, say so and continue. If the user says "use your defaults", record them as the agreed answers.

## Phase 2: Design
5. Restate the agreed answers as decisions (D1, D2, ...).
6. For each criterion list the cases: happy path, boundaries (below, at, above), invalid input, missing resources, and anything a decision added.

## Phase 3: Generate
7. Write tests in the team's frameworks, copying the style of the reference files. Never touch production data stores; use the project's test fixtures.
8. Tag every test with its criterion using the team's tag convention (add more than one tag when a test covers several criteria). Canonical criterion id: `<KEY>-<n>`.
9. Do not modify production code. If a test needs something that does not exist yet, keep it strict and label it **expected red** in the report.
10. Write the traceability doc. Its first line is `<!-- criteria: <KEY>-1, <KEY>-2, ... -->`, listing every criterion id; `tag-check` reads this line.

## Phase 4: Verify and report
11. Run the test commands, and each criterion on its own via the filter. Run the tag check. Report results exactly as observed; failures only because the feature is not built are "expected red" with the missing piece named; any other failure is a real problem.
12. Output the **Traceability table**.

## Output formats
```
Ambiguity report: <KEY> <summary>
AC1 "<quoted criterion>"  -> OK | AMBIGUOUS
Q1 (AC<n>): <question>
   Proposed default: <answer>. Why: <reason>
Untestable by automation: <criterion> -> <what is needed instead>
Waiting for your answers before generating tests.
```
```
Traceability: <KEY>
| Criterion | Decision(s) | Tests | Result |
|---|---|---|---|
| AC1 <short text> | D1 | <test names> | green / expected red (<missing piece>) |
Uncovered criteria: <none | list with reason>
Test run: <commands and counts>   Tag check: <PASS | FAIL details>
```

## Rules
- Never assert behaviour the ticket does not state, unless a decision records it. Never weaken or delete a test to make it pass; never assert a bug.
- Every criterion has at least one test, or appears under "Uncovered criteria" with a reason.
- The tracker is read-only for this skill: do not comment on or transition tickets. Do not commit or push unless the user asks.
- If you could not run something, say so.
