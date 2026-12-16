---
name: pr-readiness-review
description: Pre-review check of a branch or PR against its Jira ticket's acceptance criteria and the team standards in the Copilot instruction files. Use when asked to review a PR, check if a branch is ready for review or merge, or draft a PR description.
---

# PR Readiness Review

Produce an evidence-based readiness verdict for the current branch. Read-only: never commit, push, merge, or comment on the PR or ticket unless asked.

## Inputs
- Diff: `git diff <base>...HEAD` (base defaults to `main`; use the user's base if given). Also read `git log <base>..HEAD --oneline`. Run these in the terminal.
- Jira key: take it from the branch name or PR title (`feature/ABC-123-...`). Fetch the ticket (summary, description, acceptance criteria) with the Atlassian MCP server configured in `.vscode/mcp.json`. If it is not connected or the key is missing, ask the user to paste the acceptance criteria. Do not guess them.
- Standards: `.github/copilot-instructions.md` plus the matching files in `.github/instructions/` (`dotnet` for `src/` and `tests/`, `angular` for `web/`).

## Steps
1. **Scope**: list the changed files and group them (API, tests, Angular, config). Flag unrelated changes.
2. **Acceptance criteria**: for each criterion, mark Met / Partly / Not met / Unverifiable, citing `file:line` as evidence.
3. **Standards**: check each changed file against the standards above. Report only real violations, each with `file:line`, why it matters and a concrete fix.
4. **Tests**: for each new or changed behaviour, find the test covering it. List behaviours with no test, and offer to draft them in the repo's existing style. Run `dotnet test` and, if `web/` changed, `npx ng test --watch=false` from `web/`; report the results as they are.
5. **Risk**: note migrations or schema changes, breaking API contracts, security issues (injection, missing validation, secrets, missing authorization) and performance concerns (N+1 queries, unbounded lists).
6. **PR description**: draft it in exactly the format enforced by the "PR format" CI check (see `.github/pull_request_template.md`). The first line is `Jira: <base>/browse/<KEY>`, where the base URL comes from the ticket's own URL (never invented) and the key is the one in the branch name. It is followed by `## Summary`, `## Changes`, `## How tested`, `## Risks` and `## Rollback`, each with real content. Also propose the PR title as `<KEY> Short description`. If the branch name has no Jira key, say so and mark the verdict NOT READY.

## Output format
```
Verdict: READY | READY WITH COMMENTS | NOT READY
Ticket: <KEY> <summary>

Acceptance criteria
- [Met|Partly|Not met|Unverifiable] <criterion>: <evidence file:line>

Findings
- [Blocker|Major|Minor] <file:line>: <issue> -> <fix>

Test gaps
- <behaviour>: <suggested test>

Test run: <commands and pass/fail counts>

Draft PR description
<markdown>
```

## Rules
- NOT READY if any criterion is Not met, any Blocker exists, or tests fail. READY WITH COMMENTS if only Major or Minor findings remain.
- Every finding cites a file and line. No citation means no finding.
- Do not report style nits that a formatter or linter would catch.
- If you could not verify something, say so; do not infer it.
