# UC3: Story-quality gate (is the story ready before sprint work starts?)

A read-only check that runs on its own when a story reaches the team's "ready for dev" status and reports gaps (no acceptance criteria, vague wording, TBDs, missing failure cases, oversized scope) before anyone starts building. Teams keep refining exactly as they do today.

Status legend used below: **verified** = run in this repo against the real Jira site (`rahul-ai-demo.atlassian.net`); **not verified** = designed or documented but not run.

## 1. Problem and sprint benefit

- **Problem:** stories reach "ready for dev" with no testable acceptance criteria, "TBD", or wording like "fast"/"warning". The gap is found mid-sprint (during build, test generation, or PR review), when it costs a context switch, a Jira round-trip and often rework. Nobody runs a manual check because nobody remembers to.
- **Sprint step it speeds up:** the hand-off from refinement/planning to development (the last refinement gate, before sprint start or before a ticket is picked up).
- **What gets faster:** the gap is flagged within the hour of the ticket becoming ready, not days later. The product owner fixes it while the context is fresh.
- **How to measure (suggested, not yet measured here):**
  1. Count of tickets that get a clarifying question or AC edit *after* being picked up (Jira changelog: description/AC edits while status is `In Progress`). Expect it to fall.
  2. Share of tickets entering the sprint with verdict READY (the gate's job summary/comment gives this).
  3. Rework: stories reopened or PRs revised because of an unclear criterion.
  Baseline two sprints before enabling, compare two sprints after.

## 2. How it fits the existing workflow

```mermaid
flowchart LR
  A[Refine story in Jira] --> B[Status: Ready for Dev]
  B -->|hourly, read-only| C[Story quality gate job]
  C --> D[Job summary / optional Jira comment]
  D --> E[PO fixes gaps if any]
  B --> F[Sprint planning / dev starts]
  G[Developer, optional] -->|asks in IDE| H[Skill: semantic review]
```

- **Plugs in:** after refinement, at the "ready for dev" status. A scheduled job queries Jira for tickets in that status and evaluates them against `definition-of-ready.json`. An engineer can also run the skill in Claude Code or Copilot for a deeper review.
- **Does NOT change:** the Jira workflow and statuses (nothing is transitioned, no new status), who refines, the sprint ceremonies, the PR process, or branch/PR rules. The gate **never blocks** a transition or a merge; it is advisory. By default it writes nothing to Jira.

## 3. Components

| Component | Type | Why it is required (what breaks without it) | Alternative considered and why rejected |
|---|---|---|---|
| `gate/story-gate.mjs` (Node 24, zero dependencies) | CLI tool | It is the check itself: evaluates five ratings and a verdict deterministically, same result every run. Without it there is nothing to run unattended. | LLM in CI: needs a model key, costs per run, non-deterministic verdicts on the same ticket, harder to defend to a panel. Rejected; the semantic part stays in the skill, where a human reads it. |
| `definition-of-ready.json` | config (instruction data) | One file holds every team-specific value (JQL, statuses, vague words, limits). Without it, adopting means editing code. | Hard-coded rules (not adoptable); rules in prose only (cannot be enforced by the job). |
| `.github/workflows/story-quality-gate.yml` | CI check / scheduler (GitHub Actions) | The trigger. Without it, the check runs only if someone remembers, which is the original problem. `schedule` + `workflow_dispatch` need no Jira admin rights and the file is versioned and reviewable. | Jira Automation rule calling GitHub `repository_dispatch` (instant, but needs Jira project-admin, a GitHub token stored in Jira, not versioned; **not verified**, kept as an optional upgrade, see below). Jira "Send web request" to a custom service (needs hosting). A Claude/Copilot hook (fires on editor events, not on Jira status changes). |
| Jira REST API v3 with an API token (read-only) | tracker API (not MCP) | A headless job cannot complete the interactive OAuth sign-in the Atlassian MCP uses. REST with a token is the lightest working way to list and read tickets from CI. | Atlassian Rovo MCP from CI: supports API-token auth only if an org admin enables it, and adds a server dependency for two read calls. **Not verified**; rejected for the unattended path. |
| `skill/` `jira-story-quality-checker` (Claude + Copilot copies) | skill | Earns its place only for judgement a script cannot make: ambiguities two developers would read differently, missing edge cases, rewritten criteria, split proposals. Used on demand through the **Atlassian MCP** (`getJiraIssue`), interactive, so OAuth works. It applies the same config, so skill and gate agree. | Removing it: the gate stays useful but gives only structural findings. Making the skill the trigger: skills do not run themselves. |
| Atlassian MCP server (`.mcp.json` / `.vscode/mcp.json`) | MCP | Lets the skill read a ticket by key in the developer's IDE session. Without it the user must paste ticket text. | Pasting text (works as the documented fallback). |

**Deliberately left out**
- **Claude Code / Copilot hooks:** hooks react to editor events (tool calls, session start), not to a ticket changing status in Jira. Nothing to hook into at refinement time.
- **Instruction files (CLAUDE.md, copilot-instructions.md):** the skill reads them if present for team standards, but this use case adds none, so it does not edit them.
- **Jira comment posting by default:** off. A comment is a write; the job summary is enough to start. See section 7.
- **A required PR check / merge gate:** the story is not in a PR yet; blocking would change the workflow.
- **LLM/agent-based scheduled automation (e.g. Copilot automations):** not evaluated hands-on; rejected on cost and determinism above.

## 4. Prerequisites

| Item | Version / scope | Access level | Used for |
|---|---|---|---|
| GitHub repository with Actions enabled | any | repo admin once, to add variables/secrets | runs the scheduled job |
| Node.js | 24 (workflow uses `actions/setup-node`); local runs need 20+ (zero dependencies) | n/a | runs `story-gate.mjs` and its tests (verified on v24.14.1) |
| Jira Cloud site | any | n/a | the tracker |
| Jira bot/service account (recommended) | a dedicated Atlassian account, not a person | **Browse projects** on the target project only; add **Add comments** only if you enable comments | identity behind the token; least privilege |
| Jira API token for that account | classic token inherits the account's permissions. Scoped token (if your org enforces them): `read:jira-work`; plus `write:jira-work` only for comments. Scoped tokens use `https://api.atlassian.com/ex/jira/<cloudId>` as base URL (**not verified**) | read-only by default | `GET /rest/api/3/search/jql` (list tickets and descriptions) |
| Repo secrets `JIRA_USER_EMAIL`, `JIRA_API_TOKEN`; repo variables `JIRA_BASE_URL`, `GATE_PROJECT_KEY`, `GATE_READY_STATUS` | n/a | Settings > Secrets and variables > Actions | credentials stay out of code; this repo already has the first three (shared with the PR-link job) |
| Atlassian Rovo MCP server (only for the skill) | endpoint `https://mcp.atlassian.com/v2/mcp` | OAuth as the developer; read tools only are used (`getJiraIssue`, `listJiraIssueComments`) | interactive review in Claude Code or Copilot |
| Claude Code and/or GitHub Copilot (agent mode) | any version supporting skills and remote MCP | n/a | runs the skill |

Reusing the existing token from the PR-link job is acceptable for a demo; in production use a separate read-only account so one token compromise has a small blast radius.

## 5. Placement

Adopting repo layout:

```
.github/workflows/story-quality-gate.yml      <- gate/story-quality-gate.yml
.github/story-gate/story-gate.mjs             <- gate/story-gate.mjs
.github/story-gate/definition-of-ready.json   <- definition-of-ready.json   (the one file you edit)
.claude/skills/jira-story-quality-checker/SKILL.md   <- skill/claude-SKILL.md    (optional)
.github/skills/jira-story-quality-checker/SKILL.md   <- skill/copilot-SKILL.md   (optional)
.mcp.json  (Claude Code)  or  .vscode/mcp.json  (Copilot, VS Code)               (optional, skill only)
```

Config to edit (`definition-of-ready.json`): the only mandatory values come from repo variables, so the file works unchanged:

| Placeholder | Where set | Example |
|---|---|---|
| `{{PROJECT_KEY}}` | repo variable `GATE_PROJECT_KEY` | `PROJ` |
| `{{READY_STATUS}}` | repo variable `GATE_READY_STATUS` | `Ready for Dev` (demo here: `To Do`, because this Jira has no such status) |
| Jira site | repo variable `JIRA_BASE_URL` | `https://your-site.atlassian.net` |

Everything else (vague words, max criteria, failure-path keywords, section headings, `output.postComment`) is in the same JSON; defaults are sensible.

MCP snippet, Claude Code (`.mcp.json`):

```json
{ "mcpServers": { "atlassian": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```

MCP snippet, GitHub Copilot in VS Code (`.vscode/mcp.json`; not verified in this repo, which has no `.vscode/mcp.json`):

```json
{ "servers": { "atlassian": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```

Tracker mapping (the Jira-specific parts are only in `story-gate.mjs` `main()`, and the ADF flattening):

| Jira | GitHub Issues | Azure DevOps | Linear |
|---|---|---|---|
| JQL `status = "Ready for Dev"` | label `ready-for-dev` via `GET /repos/{o}/{r}/issues?labels=` | WIQL `[System.State] = 'Ready'` | `issues(filter:{state:{name:{eq:"Ready"}}})` |
| ADF description (`adfToText`) | Markdown body (no conversion needed) | HTML/Markdown field | Markdown |
| Comment via `/issue/{key}/comment` | `POST /issues/{n}/comments` | work item comments API | `commentCreate` |

The rules engine (`evaluate`) works on plain text and is tracker-neutral. Only the fetch/comment functions need replacing. Other trackers are **not verified**.

## 6. Setup steps (about 10 minutes) and verification

1. Copy the files per section 5 (2 min).
2. Create the bot account and token, give it Browse on the project (3 min).
3. In the repo: add secrets `JIRA_USER_EMAIL`, `JIRA_API_TOKEN`, variables `JIRA_BASE_URL`, `GATE_PROJECT_KEY`, `GATE_READY_STATUS` (3 min).
4. Merge to the default branch (scheduled workflows only run from it). Adjust the cron if hourly is too frequent (2 min).
5. Optional: copy the skill and MCP config.

**Verification**
- Local unit tests (run from this folder's repo; tests are not copied to adopting repos): `node --test "usecases/03-story-quality-gate/gate/test/*.test.mjs"` → 10/10 pass (verified).
- Live check on specific tickets: Actions > Story quality gate > Run workflow, `keys` = `ET-3,ET-9,ET-12`; read the job summary. Verified on the PR for this change (see sample).
- Live check of the real trigger query: run the workflow with no keys; it lists tickets in the ready status. Verified (found ET-13..ET-17).

**Real sample output** (GitHub Actions run against `rahul-ai-demo.atlassian.net`, read-only, no comment posted):

```
### ET-3 Prevent future-dated expenses
**Verdict: READY**
| Goal | PASS | "As a user, I want" |
| Acceptance criteria | PASS | 4 criteria, none vague |
| Edge cases | PASS | failure/boundary wording in criteria ("400") |

### ET-12 Add Jira story-quality checker skill
**Verdict: READY WITH CHANGES**
| Edge cases | WEAK | no failure or boundary case in the criteria |
1. [should-fix] Edge cases: no invalid-input, boundary, or error behaviour is stated.

### ET-14 Use case 3: generic story-quality gate      (a real "To Do" ticket, no AC yet)
**Verdict: NOT READY**
| Acceptance criteria | FAIL | not stated |
1. [blocker] Acceptance criteria: none found under an "Acceptance criteria" heading. Evidence: not stated
```

ET-9 → READY (all five PASS). Honest reading: ET-12 is arguably fine for a tooling task, which shows the keyword heuristic for edge cases is a nudge, not a judgement. The skill is the place to resolve that.

Not verified: comment posting (`GATE_COMMENT=true`), running the skill itself end to end (I only read ET-3/9/12/14 through the Atlassian MCP `getJiraIssue`/search tools to obtain ticket text), Copilot-side skill execution, scoped API tokens, other trackers, the Jira Automation trigger.

## 7. Tradeoffs, limits and security notes

- **Heuristic, not intelligent:** keyword/regex checks produce false positives and negatives. Tuning the config fixes most; the skill covers semantics. It cannot tell if a criterion is *correct*.
- **Format dependence:** acceptance criteria are found under a heading such as "Acceptance criteria" (configurable). Teams using a custom AC field or Gherkin in another field need a small change in `main()` (add the custom field id to `fields`).
- **Latency:** up to one cron interval plus GitHub scheduling delay (can be minutes late). Scheduled workflows are paused after 60 days without repo activity. For instant feedback use the optional Jira Automation rule (Send web request to the GitHub `repository_dispatch` API; **not verified**; needs Jira project admin and a GitHub token held in Jira).
- **Repeated reports:** in report-only mode the same ticket appears every run. With comments enabled, a hidden marker plus content hash means one comment per ticket version.
- **Writes:** off by default. If enabled, the only write is "add comment" on non-READY tickets; grant Add comments on that project only. Unverified live.
- **Secrets:** token comes from repo secrets, never in code or logs; workflow inputs are passed through env vars (no script injection); `contents: read` only; actions pinned to commit SHAs; fork PRs have no secrets and the job skips the Jira call.
- **Data:** ticket text is processed inside GitHub's runner only; nothing is sent to a model or third party by the gate. The skill sends ticket text to your chosen AI assistant, like any IDE chat.
- **Cost:** a few Actions minutes per day, no model usage.
- **JQL gotcha found in testing:** `labels not in (x)` silently drops unlabelled tickets in Jira; the shipped JQL uses `(labels is EMPTY OR labels != x)`. Opt a ticket out with the label `skip-quality-gate`.

## 8. Likely panel questions

1. **Why a script and not an AI agent?** Verdicts must be repeatable and free; the same ticket gets the same answer. Structure problems are rule-checkable. The LLM is used where judgement is needed (skill), on demand, with a human reading the result.
2. **Why isn't the MCP used for the automatic check?** MCP sign-in is interactive OAuth, which a scheduled job cannot complete, and it would add a server dependency for two read calls. REST with a read-only token is simpler and verified. MCP is used where it fits: the developer's interactive skill.
3. **Why keep the skill at all?** Because ambiguity, missing edge cases and proposed rewrites need reading comprehension. Without it the gate is structural only. It reads the same config, so the two never disagree.
4. **Does this change our workflow?** No new status, no transition, no blocking check, no extra meeting. It adds a report after the "ready" status the team already uses.
5. **What permissions does it need and what can go wrong?** Jira Browse on one project via a dedicated account; read-only by default; the worst case is a leaked token that can read that project. Comments are opt-in and need Add comments only.
6. **Why not a Jira Automation rule?** It would be instant, but needs project-admin, stores a GitHub token inside Jira and is not versioned or reviewable. It is documented as an optional upgrade and is **not verified** here.
7. **Does it work with another tracker or another team?** Rules and config are tracker-neutral; only the fetch/comment functions are Jira-specific (mapping table in section 5). Jira reuse by another team = change three repo variables.
8. **How do we know it helps?** Measure AC/description edits after pickup and the share of READY tickets before and after (section 1). No improvement numbers are claimed yet.
9. **What if it is wrong about a ticket?** It is advisory; add the label `skip-quality-gate` or tune the config. Nothing is blocked.
10. **Why hourly cron and not on status change?** It needs no Jira admin and no inbound webhook; one hour of latency is acceptable ahead of sprint start. Instant triggering is the optional upgrade.
