# PR readiness: team configuration

The only file an adopting team edits. `SKILL.md` reads every team-specific value from here.

| Setting | Value |
|---|---|
| Base branch | `main` |
| Tracker | `jira` (one of: `jira`, `github-issues`, `none`) |
| Tracker key pattern | `[A-Z][A-Z0-9]+-[0-9]+` (regex, matched against branch name, then PR title) |
| Tracker base URL | `https://rahul-ai-demo.atlassian.net` (ticket link is `<base>/browse/<KEY>`) |
| Tracker access | Atlassian MCP server named `atlassian` (read-only use), configured in `.vscode/mcp.json` |
| Standards files | `.github/copilot-instructions.md`; `.github/instructions/dotnet.instructions.md` for `src/**` and `tests/**`; `.github/instructions/angular.instructions.md` for `web/**` |
| PR template | `.github/pull_request_template.md` |
| Branch pattern | `feature/<KEY>-short-description` |
| Title pattern | `<KEY> Short description` |

## Test commands (run only when a changed path matches)

| Changed path glob | Command | Working dir |
|---|---|---|
| `src/**`, `tests/**` | `dotnet test` | repo root |
| `web/**` | `npx ng test --watch=false` | `web/` |

## Extra risk prompts (optional, team-specific)
- Money must be `decimal`; no EF entities returned from endpoints.
