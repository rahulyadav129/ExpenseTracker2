# AI use cases for the sprint workflow: index

Five independent, team-agnostic use cases. Each removes one repeatable, mechanical step from a normal sprint (ready check, implementation, review, architecture conformance, stand-up) without changing the team's branches, tracker statuses, PR template, reviewers or merge rules. Everything team-specific (tracker URL, key pattern, commands, thresholds) lives in one config file per use case, so adopting means editing config, not code. Each folder's README has the full detail: problem, components with "what breaks without it", prerequisites, placement, setup, verification and limits.

> **Examples vs requirements.** Names such as `ET-3`, `.NET`, `Angular`, `rahul-ai-demo.atlassian.net` and `ExpenseTracker` appear in these folders only as examples from the demo repo where the use cases were built. They are never requirements. Where a section says "demo" or "here", substitute your own values.

## 1. The five use cases

| # | Folder | Problem it solves | Benefit |
|---|---|---|---|
| UC1 | [`01-pr-readiness-gate`](01-pr-readiness-gate/README.md) | Reviewers spend their first pass on things a machine can check: missing tests, a PR that does not match its ticket, standards violations, an empty "How tested". Each costs a review round-trip. | One on-demand, read-only command gives an evidence-based verdict (acceptance criteria met, standards, tests, PR description) before a human is asked. Review starts at design and logic. |
| UC2 | [`02-story-to-tests`](02-story-to-tests/README.md) | Tests written from vague criteria are untraceable, and "is every criterion covered?" is checked by eye in review. Tags rot as criteria change. | A skill challenges ambiguous criteria first, then generates tests that name the criterion they prove. A tag check (hook + CI) fails when naming drifts. |
| UC3 | [`03-story-quality-gate`](03-story-quality-gate/README.md) | Stories reach "ready for dev" with no testable criteria, "TBD" or vague words; the gap is found mid-sprint at the cost of rework. | A scheduled, read-only job rates each ready story (goal, criteria, edge cases, size) within the hour; an optional skill adds a judgement review. |
| UC4 | [`04-architecture-guard`](04-architecture-guard/README.md) | Architecture decisions live in heads or a wiki; violations are caught late in review or never. | Decisions are recorded as checkable ADRs. A deterministic checker (pre-push + CI) and an on-demand skill report violations with `file:line` before review. |
| UC5 | [`05-sprint-health-digest`](05-sprint-health-digest/README.md) | Blockers hide between tools: a PR waits for review while the ticket says "In Progress"; CI is red; ticket and PR states disagree. | A scheduled, read-only digest joins tracker and GitHub data and lists what is blocked or about to slip, as stand-up input. |

None of them writes to the tracker or to PRs by default, and none blocks a merge except the CI checks a team chooses to mark as required (UC2, UC4).

## 2. Comparison: which component each use case needs, and why

Legend: **Core** = the use case breaks without it. **Optional** = useful, not required. **-** = deliberately not used (reason in the use case README).

| Component | UC1 PR readiness | UC2 Story to tests | UC3 Story quality | UC4 Architecture guard | UC5 Sprint digest |
|---|---|---|---|---|---|
| **Skill** | **Core**: the gate itself, fixed procedure and output format | **Core**: challenge criteria, then generate tagged tests | Optional: judgement review the script cannot make | **Core**: judges what regex cannot (layering, missing tests) | -: logic is deterministic code |
| **MCP / connector** | Optional: tracker MCP, read-only, to fetch criteria (fallback: paste them) | Optional: tracker MCP, read-only (fallback: paste) | Optional, skill only: tracker MCP. The scheduled job uses the tracker REST API + token instead, because headless runs cannot do interactive OAuth | - : everything is in git | -: tracker REST + `gh` on a schedule. MCP only for ad hoc runs with `--jira-file` |
| **Hook** | -: would make the gate mandatory and local; CI covers the mechanical part | Optional: git `pre-commit` runs the tag check in the inner loop | - : nothing to hook, the trigger is a tracker status | Optional: git `pre-push` runs the ADR checker before a PR exists | - : runs outside any developer session |
| **CI** | Optional: PR-format check, the part that must be enforced | **Core** for enforcement: tag check cannot be bypassed like a local hook | **Core**: the scheduler (cron + manual run) | **Core** for enforcement: same command as the hook, not bypassable | **Core**: the schedule, runner and read-only token |
| **Automation** (unattended run) | - | - | **Core**: the scheduled job is the use case | - | **Core**: the scheduled job is the use case |
| **Instruction file** | Read: existing standards file is what the skill checks against | One line pointing at the tag check | -: reads standards if present, adds none | One line pointing at the ADR folder | - |
| **Config file you edit** | `config.md` | "Team profile" table in `SKILL.md` + `story-tests.config.json` | `definition-of-ready.json` | ADR files in `docs/decisions/` (optional `adr-check` blocks) | `digest.config.json` |

Why the pattern: use a **skill** where judgement is needed and a human reads the result; use **code + CI/schedule** where the answer is deterministic and must run unattended; use a **git hook** only for fast local feedback backed by CI; use an **MCP** only for interactive, read-only access to a tracker; use an **instruction file** only to make an agent aware that the rule exists.

## 3. Prerequisites and permissions (least privilege)

| Use case | Tools | Access needed | Secrets | Setup time* |
|---|---|---|---|---|
| UC1 | git; `gh` optional; Claude Code or GitHub Copilot with skills; tracker MCP optional | Repo read; tracker **browse/read** only. CI (optional): `contents: read` | None in files; MCP uses interactive OAuth per developer | ~10 min |
| UC2 | Node 18+; git; Claude Code or Copilot; tracker MCP optional; your test runner | Tracker read only; CI `contents: read` | None | ~10 min |
| UC3 | Node (20+ locally, 24 in the workflow); GitHub Actions; a tracker bot account and API token; skill + MCP optional | Repo admin once (variables/secrets); bot with **Browse projects** on one project; "Add comments" only if you enable comments | Repo secrets for the tracker user and token; repo variables for URL, project key, ready status | ~10 min plus bot/token creation |
| UC4 | Node 18+; git; Claude Code or Copilot (read-only git allowed); GitHub Actions | Repo write to add files and `.github/`; CI `contents: read` | None | ~10 min plus time to write 3-5 ADRs |
| UC5 | Node 20+; GitHub Actions; `gh` (preinstalled on hosted runners); tracker bot account and API token | Actions scopes `contents`, `pull-requests`, `checks`, `actions`: all **read**; bot with Browse projects | Repo secrets for the tracker user and token; optional chat webhook URL | ~10 min plus bot/token creation |

\* Setup times are the estimates stated in each README (copy files, edit config, add secrets, run once); they assume the prerequisites already exist. They were not independently timed.

Common rules across all five: no secrets in files (use repo secrets or per-developer OAuth); read-only tokens; a dedicated bot account instead of a personal token for scheduled jobs; ticket and PR text is untrusted input to any AI step; GitHub Actions are pinned to full commit SHAs.

## 4. Recommended adoption order

1. **UC1 PR readiness gate.** Smallest footprint: advisory, read-only, no secrets, no CI change required. Gives value on the first PR and builds trust in the "skill + config" pattern.
2. **UC4 Architecture guard.** No credentials and no tracker. Needs a few ADRs, which are valuable on their own. Add the CI job once the rules have been back-tested on past merges.
3. **UC2 Story to tests.** Builds on UC1 (same tracker access) and benefits from UC4's habit of recorded standards. Add CI enforcement after a trial sprint.
4. **UC3 Story quality gate.** Needs a tracker bot and token and an admin to set repo variables. Do it once the team trusts the earlier checks; it improves the input to UC2.
5. **UC5 Sprint health digest.** Needs the most data to be useful (PRs linked to tickets by key, a sprint in flight). Start it as manual run only, compare against the board once, then enable the schedule.

Order is a recommendation, not a dependency: each use case runs standalone.

## 5. Files and where to wire them

| Concern | Claude Code | GitHub Copilot |
|---|---|---|
| Repo instructions | `CLAUDE.md` | `.github/copilot-instructions.md` (+ `.github/instructions/*`) |
| Skills | `.claude/skills/<name>/SKILL.md` | `.github/skills/<name>/SKILL.md` |
| Tracker MCP | `.mcp.json` (`mcpServers`) | `.vscode/mcp.json` (`servers`) |
| Local permissions | `.claude/settings.json` (shared), `.claude/settings.local.json` (personal, git-ignored) | per tool prompt |

Config files per use case: UC1 `config.md` (in the skill folder); UC2 `story-tests.config.json`; UC3 `definition-of-ready.json`; UC4 ADRs in `docs/decisions/`; UC5 `digest.config.json`.

### Hooks: documented, not wired into `.claude/settings.json`

The only hooks in these use cases are **git hooks**, which are tool-agnostic (work for Claude, Copilot and humans) and are activated per clone. Claude Code tool hooks were evaluated in UC1, UC2 and UC4 and rejected: they only fire in Claude sessions, so they leave everyone else uncovered, and CI is the real gate. Wiring a git hook through a shared settings file would also change every contributor's commit and push behaviour and cannot be done from `.claude/settings.json`; so nothing is wired and `.claude/settings.local.json` is untouched. Opt in per clone with the snippets below (paths shown for this repo; adjust in yours):

```sh
# UC2: block a commit that adds an untagged test (optional, CI is the backstop)
cp usecases/02-story-to-tests/template/git-hooks/pre-commit .git/hooks/pre-commit
# the hook calls tools/story-tests/tag-check.mjs; in this repo use
# .github/skills/jira-test-generator/tag-check.mjs (edit the last line of the copied hook)

# UC4: run the ADR checker before every push (optional, CI is the backstop)
mkdir .githooks && cp usecases/04-architecture-guard/hooks/pre-push .githooks/pre-push
git config core.hooksPath .githooks
# the hook runs tools/architecture-guard/adr-check.mjs; in this repo set
# ADR_GUARD_SCRIPT=usecases/04-architecture-guard/tools/adr-check.mjs
```

Optional shared Claude permissions for the read-only commands the UC4 skill needs (add to `.claude/settings.json`, merging into any existing `permissions.allow`; do not replace the file, and keep `settings.local.json` for personal rules):

```json
{
  "permissions": {
    "allow": [
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "Bash(node tools/architecture-guard/adr-check.mjs:*)"
    ]
  }
}
```

## 6. Status of each use case in this demo repo

| UC | Live in this repo | Template only (copy to adopt) |
|---|---|---|
| UC1 | Skill + `config.md` in `.claude/skills/` and `.github/skills/`; `pr-format.yml` | `template/` (generic copies) |
| UC2 | Skill + `tag-check.mjs` + config in both skill folders | `template/ci/story-tests-check.yml`, `template/git-hooks/pre-commit` |
| UC3 | `.github/workflows/story-quality-gate.yml` runs from `usecases/03-story-quality-gate/`; skills in both folders | `gate/` files for an adopting repo layout |
| UC4 | Skill in both folders; ADRs with `adr-check` blocks in `docs/decisions/` | `ci/architecture-guard.yml`, `hooks/pre-push`, `tools/` (not yet a live workflow) |
| UC5 | `.github/workflows/sprint-health-digest.yml` (manual trigger only) runs from `usecases/05-sprint-health-digest/` | n/a |

What each README marks **not verified** (for example Copilot-side skill loading, scoped tokens, other trackers, comment posting, UC5 workflow runs) stays not verified here; this index adds no new claims. The five scripts' unit tests (`node --test` on each folder) pass; see the PR for the run.
