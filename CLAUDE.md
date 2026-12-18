# Expense Tracker: team standards

.NET 10 minimal API (`src/ExpenseTracker.Api`, EF Core + SQLite) with an Angular 21 frontend (`web/`). Tests: xUnit in `tests/`, Vitest in `web/`.

## Commands
- Backend: `dotnet build`, `dotnet test`, `dotnet run --project src/ExpenseTracker.Api`
- Frontend (from `web/`): `npm start`, `npx ng build`, `npx ng test --watch=false`

## .NET standards
- Money is `decimal`, never `double`/`float`.
- Endpoints live in `Endpoints/*Endpoints.cs` as extension methods; `Program.cs` only wires them up.
- Request/response types are DTO records in `Models/Dtos.cs`. Never return EF entities from an endpoint.
- Every endpoint that touches the DB takes a `CancellationToken` and uses async EF methods.
- Read-only queries use `AsNoTracking()`.
- Validate input and return `Results.ValidationProblem` (400); duplicate or in-use resources return 409; missing return 404.
- No secrets or connection strings in code; use configuration.
- Every new endpoint needs integration tests in `tests/` for the happy path and the main failure paths. Tests use `ApiFactory` (in-memory SQLite), never the real DB file.
- A test that verifies a Jira acceptance criterion carries `[Trait("AC", "<KEY>-<n>")]` (for example `ET-2-1`), so `dotnet test --filter "AC=ET-2-1"` runs the tests for one criterion. Angular specs start the test name with `[<KEY>-AC<n>]`. The `jira-test-generator` skill produces these.

## Angular standards
- Standalone components, `inject()` for DI, signals for component state.
- Use the built-in control flow (`@if`, `@for` with `track`), not `*ngIf`/`*ngFor`.
- Reactive forms with validators that mirror the API rules.
- All HTTP calls go through `core/api.service.ts`; components never call `HttpClient` directly.
- Handle the error path of every subscription and show a user-visible message.
- No `any`; shared types live in `core/models.ts`.

## Pull requests
- One Jira ticket per PR; branch name `feature/<JIRA-KEY>-short-description`; PR title starts with the key (`ET-123 Short description`).
- The PR description follows `.github/pull_request_template.md`: first line `Jira: <site>/browse/<KEY>` (same key as the title), then non-empty `## Summary`, `## Changes`, `## How tested`, `## Risks` and `## Rollback`.
- The "PR format" CI check enforces all of this and, once it passes, adds the PR link to the Jira ticket. Fix a failing check by editing the PR, not by bypassing it.
- Dependabot PRs (`dependabot/*` branches) are exempt from the Jira format; all other checks still apply.
- Third-party GitHub Actions are pinned to a full commit SHA with the version in a trailing comment; Dependabot bumps them. Never use a floating tag such as `@v4`.
- `.github/`, `.claude/`, `.mcp.json` and `CLAUDE.md` are covered by CODEOWNERS.
- Run the `pr-readiness-review` skill before requesting human review.
- Architecture decisions are recorded in `docs/decisions/`; the `architecture-verification` skill checks a change against them.

## AI use cases
- Generic, reusable AI workflow use cases live in `usecases/` (index: `usecases/README.md`); they add no rules of their own beyond the ones above.
- Config files, edit these rather than the scripts: `.claude/skills/pr-readiness-review/config.md`, `.claude/skills/jira-test-generator/story-tests.config.json`, `usecases/03-story-quality-gate/definition-of-ready.json`, `docs/decisions/` (ADRs), `usecases/05-sprint-health-digest/digest.config.json`.
- Before opening a PR, optionally run `node .claude/skills/jira-test-generator/tag-check.mjs --base origin/main` (test tags) and `node usecases/04-architecture-guard/tools/adr-check.mjs --base origin/main` (ADR rules).
