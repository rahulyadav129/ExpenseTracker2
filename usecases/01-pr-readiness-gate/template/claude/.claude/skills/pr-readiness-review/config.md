# PR readiness: team configuration

The only file an adopting team edits. `SKILL.md` reads every team-specific value from here.
Replace every `<PLACEHOLDER>`.

| Setting | Value |
|---|---|
| Base branch | `<main>` |
| Tracker | `<jira>` (one of: `jira`, `github-issues`, `none`) |
| Tracker key pattern | `<[A-Z][A-Z0-9]+-[0-9]+>` (regex, matched against branch name, then PR title) |
| Tracker base URL | `<https://your-site.atlassian.net>` (ticket link is `<base>/browse/<KEY>`; ignore for non-Jira) |
| Tracker access | Atlassian MCP server named `atlassian` (read-only use) <!-- Copilot: configured in .vscode/mcp.json --> |
| Standards files | `<CLAUDE.md>` <!-- Copilot: .github/copilot-instructions.md + .github/instructions/*.instructions.md --> |
| PR template | `<.github/pull_request_template.md>` |
| Branch pattern | `<feature/<KEY>-short-description>` |
| Title pattern | `<<KEY> Short description>` |

## Test commands (run only when a changed path matches)

| Changed path glob | Command | Working dir |
|---|---|---|
| `<src/**>` | `<your test command>` | `<repo root>` |

## Extra risk prompts (optional, team-specific)
- `<e.g. every endpoint needs an authorization check>`
