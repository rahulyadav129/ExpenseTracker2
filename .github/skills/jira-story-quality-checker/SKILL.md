---
name: jira-story-quality-checker
description: Reviews a Jira story for quality before development starts - clear goal, testable acceptance criteria, ambiguities, missing edge cases, scope and size - and gives a read-only verdict with evidence and suggested rewrites of weak criteria. Use when the user asks if a ticket is ready to build, to review or groom a story, or to check the quality of a Jira key like ET-9.
---

# Jira Story Quality Checker

Judge whether a Jira story is ready for development, using only what the ticket says. Report evidence for every finding. This skill is read-only.

It is the semantic layer of the story-quality gate. An automated, deterministic gate (`story-gate.mjs`, run on a schedule) already catches structural gaps (no acceptance criteria, vague words, TBD markers). Use this skill when a person wants the judgement the script cannot give: ambiguities two developers would read differently, missing edge cases, suggested rewrites, split proposals.

## Inputs
- Jira key from the user (or from the branch name `feature/<KEY>-...`). Fetch the ticket by key with the Atlassian MCP tool `getJiraIssue` (add `listJiraIssueComments` only if comments change the requirements). Use the site from your MCP config (`<your-site>.atlassian.net`). Fields: summary, description, acceptance criteria, type, status. The server is configured in `.vscode/mcp.json`. If they are unavailable or not connected, ask the user to paste the ticket text. Do not invent a ticket or its criteria.
- Team rules: if `definition-of-ready.json` exists (`usecases/03-story-quality-gate/` here, `.github/story-gate/` in an adopting repo), apply its vague words, size limits and failure-path keywords so the skill and the gate never disagree. Optional.
- Standards for judging gaps (use whatever the repo has; skip if none): `.github/copilot-instructions.md` and the scoped `.github/instructions/*.instructions.md` files (for example validation returns 400, duplicates 409, missing 404; money is `decimal`; every endpoint needs failure-path tests).

## Checks
Run all five. For each, give a rating (PASS / WEAK / FAIL) and quote the ticket text that justifies it. If the ticket is silent, say "not stated" instead of guessing.

1. **Goal**: states who benefits, what they can do, and why (the value). FAIL if the goal is only a task list or a technical change with no outcome.
2. **Acceptance criteria (AC)**: number them AC1, AC2, ... exactly as written. Each must be observable and verifiable by a test with one clear pass/fail result. Flag a criterion when:
   - it is subjective or undefined ("fast", "user-friendly", "properly", "warning");
   - an outcome is unspecified (status code, exact value, rounding, ordering, message text);
   - an input is unspecified (format, boundary, time zone, month window);
   - it mixes several behaviours in one line, or contradicts another criterion;
   - it cannot be verified by an automated test (say what it needs instead).
   FAIL if there are no criteria.
3. **Ambiguities**: terms, actors, data or behaviours that two developers could read differently. Each becomes a question with a proposed default and the reason (existing code, `CLAUDE.md`, or convention).
4. **Missing edge cases**: invalid or empty input, boundaries (below, at, above), not found, duplicates or conflicts, permissions, concurrency, empty states, error paths in the UI, and data or contract impact. List only gaps relevant to this story, each tied to the criterion or scope line it affects.
5. **Scope and size**: flag a story that bundles independent outcomes, spans many layers or areas with no breakdown, has open-ended wording ("etc.", "and more"), or looks too big for one PR (suggest a split into smaller stories). Also flag missing dependencies, out-of-scope statements, or an unclear definition of done.

## Verdict
- **READY**: Goal and AC pass; no blocking ambiguity.
- **READY WITH CHANGES**: buildable, but fix the listed weak criteria or answer the questions first (none of them blocks starting design).
- **NOT READY**: no goal, no criteria, or a blocking ambiguity or contradiction.
State the verdict first, then the reasons. Every finding must cite evidence (a quote from the ticket, or "not stated").

## Suggested rewrites
For each weak or failing criterion, give the original (quoted) and a rewrite that is specific and testable, ideally Given/When/Then or an exact request/response. Mark each rewrite as a **proposal**: where it adds a detail the ticket does not state (a status code, a boundary), label it as an assumption for the ticket owner to confirm.

## Output format
```
Story quality: <KEY> <summary>
Verdict: READY | READY WITH CHANGES | NOT READY - <one-line reason>

| Check | Rating | Evidence |
|---|---|---|
| Goal | PASS/WEAK/FAIL | "<quote>" or not stated |
| Acceptance criteria | ... | AC<n> ... |
| Ambiguities | ... | ... |
| Edge cases | ... | ... |
| Scope and size | ... | ... |

Findings
1. [blocker|should-fix|nice-to-have] <check> - <issue>. Evidence: "<quote>" | not stated

Questions for the ticket owner
Q1 (AC<n>): <question>. Proposed default: <answer>. Why: <reason>

Suggested rewrites
AC<n> original: "<quote>"
AC<n> proposed: <rewrite>   (assumption: <detail to confirm>)

Missing edge cases
- <case> (affects AC<n>)

Suggested split (only if too big)
- <story 1> / <story 2>
```

## Rules
- Read-only. Never edit, comment on, transition or create Jira issues, and do not change repository files, unless the user explicitly asks (then confirm what will be written first).
- Quote the ticket; never paraphrase a criterion into something it does not say. Never invent acceptance criteria, requirements or ticket content.
- Do not fail a ticket for gaps outside its stated scope; mark those as nice-to-have at most.
- If the ticket cannot be read, stop and ask for the pasted text.
- Be specific and brief: no generic advice that is not tied to this ticket.
- Do not commit or push unless the user asks.
