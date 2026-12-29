# Claude Code vs GitHub Copilot: the same use case in both tools

Use case 1 (PR readiness review plus enforced PR format) is built once for each tool. Same standards, same Jira ticket, same output format.

## Side by side

| Concern | Claude Code | GitHub Copilot (VS Code) |
|---|---|---|
| Repo-wide standards | `CLAUDE.md` | `.github/copilot-instructions.md` |
| Scoped standards | Not file-scoped in this repo (one file) | `.github/instructions/*.instructions.md` with `applyTo` globs: `dotnet` and `angular` files load only for matching paths |
| Reusable workflow | Skills: `.claude/skills/pr-readiness-review/SKILL.md`, `.claude/skills/jira-test-generator/SKILL.md` | Skills: `.github/skills/pr-readiness-review/SKILL.md`, `.github/skills/jira-test-generator/SKILL.md` (same format) |
| Legacy reusable prompt | Slash commands | `.github/prompts/*.prompt.md`: not loaded by the newer Copilot harness; the older local harness is removed Feb 2027 |
| Jira access | MCP, `.mcp.json` (`mcpServers`) | MCP, `.vscode/mcp.json` (`servers`) |
| Same MCP server? | Yes: Atlassian remote server | Yes: `https://mcp.atlassian.com/v2/mcp`, OAuth |
| Enforcement | CI "PR format" check (tool independent) | Same CI check |

## Key findings

1. **The skill format is shared.** Both tools use a folder containing `SKILL.md` with `name` and `description` frontmatter. The name must be lowercase letters, digits and hyphens and match the folder name. The Copilot docs also say Copilot can read `.claude/skills/`, so a team could keep a single copy. We chose separate copies, because the Copilot version points at Copilot's instruction files and has different tool wording.
2. **Instructions are where the tools differ most.** Copilot lets you scope rules by path (`applyTo`), which keeps the context small. It also lets you exclude a file from code review or the cloud agent with `excludeAgent`.
3. **Prompt files are a legacy path.** `.prompt.md` files still exist, but the docs say the new Copilot harness does not load them and recommend converting them to skills. Building new work as skills avoids a migration.
4. **Enforcement does not live in either AI tool.** The PR template and the CI check apply to every contributor, including people who use neither tool. The AI tools generate compliant PRs; CI guarantees it.
5. **One MCP server serves both.** The Jira integration is configured once per tool, but the server is the same.

## Tradeoffs to be ready to defend

- **Duplicated skill and standards files can drift.** Mitigations: keep one source of truth (Copilot can read `.claude/skills/`), a CI check that fails when the two copies diverge, or generate one from the other.
- **Path-scoped instructions vs one file.** Scoped files save context and are easier to own per team, but there are more files to find and maintain.
- **Skills vs prompt files.** Skills are portable across tools and loaded on demand; prompt files give per-prompt `agent`, `model` and `tools` control but are being phased out.
- **OAuth to Jira.** Each developer signs in with their own account, so the AI sees only what they can see. API tokens are possible but shared tokens widen access.

## Not verified here

- The Copilot skill and instruction files were written from the documentation and have not yet been run in VS Code by the author. The first run should confirm that the skill loads, that `applyTo` scoping works, and that the Atlassian server connects.
- Whether Copilot has an equivalent of Claude Code hooks was not checked.

## Sources

- [Use prompt files in VS Code](https://code.visualstudio.com/docs/agent-customization/prompt-files)
- [Agent Skills reference (VS Code)](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference)
- [Migrate customizations to the Copilot harness](https://code.visualstudio.com/docs/agent-customization/migrate-customizations)
- [Use custom instructions in VS Code](https://code.visualstudio.com/docs/copilot/customization/custom-instructions)
- [MCP configuration reference (VS Code)](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- [Getting started with the Atlassian Rovo MCP Server](https://developer.atlassian.com/cloud/rovo-mcp/guides/getting-started/)
