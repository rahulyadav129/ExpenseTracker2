# Expense Tracker: repo-wide instructions for GitHub Copilot

.NET 10 minimal API (`src/ExpenseTracker.Api`, EF Core + SQLite) with an Angular 21 frontend (`web/`). Tests: xUnit in `tests/`, Vitest in `web/`. Stack-specific rules live in `.github/instructions/` and load only for matching files.

## Commands
- Backend: `dotnet build`, `dotnet test`, `dotnet run --project src/ExpenseTracker.Api`
- Frontend (from `web/`): `npm start`, `npx ng build`, `npx ng test --watch=false`

## Always
- Never put secrets or connection strings in code; use configuration.
- Every new behaviour needs tests, including the main failure paths.
- Run the build and tests before saying work is done, and report the real results.
- Do not invent Jira acceptance criteria. If the ticket cannot be read, ask for them.

## Pull requests
- One Jira ticket per PR. Branch: `feature/<KEY>-short-description`. Title: `<KEY> Short description`.
- The description follows `.github/pull_request_template.md`: first line `Jira: <site>/browse/<KEY>` (same key as the title), then non-empty `## Summary`, `## Changes`, `## How tested`, `## Risks`, `## Rollback`.
- The "PR format" CI check enforces this. Fix a failing check by editing the PR, never by bypassing it.
- Third-party GitHub Actions are pinned to a full commit SHA with the version in a trailing comment. Never use a floating tag such as `@v4`.
- Before requesting human review, run the `pr-readiness-review` skill.
- Architecture decisions are recorded in `docs/decisions/`; the `architecture-verification` skill checks a change against them.

## AI use cases
- Generic, reusable AI workflow use cases live in `usecases/` (index: `usecases/README.md`); they add no rules of their own beyond the ones above.
- Config files, edit these rather than the scripts: `.github/skills/pr-readiness-review/config.md`, `.github/skills/jira-test-generator/story-tests.config.json`, `usecases/03-story-quality-gate/definition-of-ready.json`, `docs/decisions/` (ADRs), `usecases/05-sprint-health-digest/digest.config.json`.
- Before opening a PR, optionally run `node .github/skills/jira-test-generator/tag-check.mjs --base origin/main` (test tags) and `node usecases/04-architecture-guard/tools/adr-check.mjs --base origin/main` (ADR rules).
