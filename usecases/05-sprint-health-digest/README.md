# UC5: Sprint health digest (ET-16)

A scheduled, **read-only** digest that joins Jira and GitHub and lists what is blocked or about to slip. It is a stand-up input, not a new meeting or process.

## 1. Problem and sprint benefit

**Problem.** Blockers hide in the gap between tools: a PR waits for review while Jira says "In Progress"; CI is red on a branch nobody looked at; a ticket is "Done" but its PR is still open (or the reverse). They are normally found at stand-up or, worse, at sprint review.

**What gets faster.** Detection of blocked work. Review waits, red CI and stalled tickets are listed before stand-up, so the team spends stand-up unblocking instead of discovering. Tracker/code mismatches are fixed the same day instead of at sprint close.

**Sprint step.** Daily stand-up (execution phase), plus a pre-sprint-review sanity check.

**How to measure** (compare two sprints before/after, from data you already have):
- Median PR "time to first review" (GitHub: PR created to first review).
- Median age of PRs at merge, and count of PRs open longer than the stale threshold at sprint end.
- Number of Jira/GitHub mismatches found at sprint review (target: 0).
- Spill-over: tickets carried to the next sprint.

No improvement numbers are claimed here; this repo has too little sprint activity to produce any.

## 2. How it fits the existing workflow

- **Plugs in:** runs on a schedule shortly before stand-up and writes a markdown report (GitHub Actions job summary + downloadable artifact, optional chat webhook). Someone glances at it at stand-up.
- **Does NOT change:** the Jira workflow/statuses, branch naming, PR template, reviews, CI, branch protection, or meeting cadence. It does not comment on PRs, transition tickets, assign reviewers, ping individuals, or block merges. It has no write access anywhere (Section 4).
- **Convention it relies on (already enforced here by the "PR format" check):** the Jira key appears in the PR title or branch name. Without that, ticket/PR matching degrades to "open PR without a ticket key" hygiene items.

## 3. Components

| Component | Type | Why it is required (what breaks without it) | Alternative considered and why rejected |
|---|---|---|---|
| `.github/workflows/sprint-health-digest.yml` | CI automation (scheduled GitHub Actions) | Provides the schedule, the runner, and a free, read-only `GITHUB_TOKEN`. Without it, nobody runs the digest. | Agent automation with Atlassian + GitHub MCP: needs a licensed agent runtime, an interactive OAuth consent that does not work headless on a runner, and non-deterministic output for what is a deterministic query. Local cron: tied to one laptop. Jira Automation/Slack apps: cannot see GitHub CI state and are per-vendor. |
| `digest.mjs` | CLI tool (Node, no dependencies) | Calls `gh` and Jira REST, applies the rules, renders markdown. | Plain bash + jq: the cross-referencing logic is not unit-testable. Marketplace "PR reminder" actions: GitHub-only, no Jira cross-check, third-party code with repo access. |
| `digest-lib.mjs` + `digest.test.mjs` | CLI tool (pure logic + tests) | Keeps rules testable without network; tests run in the workflow before the digest, so a rule regression fails loudly. | Single untested script: threshold/matching bugs would produce silent false all-clears. |
| `digest.config.json` | Config | The single place for team-specific values (project key, JQL, thresholds, webhook env var name). Without it, adopters edit code. | Env vars only: too many knobs, not reviewable in a PR. |
| `gh` CLI | CLI tool | GitHub reads (PRs, reviews, checks, runs); preinstalled on `ubuntu-latest`. | Raw REST/GraphQL: more code for the same data. |
| Jira REST API (API token) | Connector | Headless Jira read on a schedule. | Atlassian MCP in the workflow: see below. |
| Secret: webhook URL (optional) | Config | Only if the team wants the digest in chat. | Mandatory chat integration: would add an account and a data egress path for teams that do not want one. |

**Atlassian MCP (`https://mcp.atlassian.com/v2/mcp`) is deliberately not in the scheduled path.** It authenticates via interactive OAuth as a person, which a headless runner cannot complete. It *is* the right tool for an ad hoc, interactive run: this sample was produced by fetching Jira through the MCP (`searchJiraIssuesUsingJql`) and feeding the result to `digest.mjs --jira-file`. Same code, same rules, two Jira sources.

**Deliberately left out**
- **Skill / instruction file:** the logic is deterministic code with unit tests; a prompt adds variance and cost for no gain. Add one only if you want an LLM-written narrative summary on top.
- **Hook:** nothing to intercept; the digest runs outside any developer session.
- **GitHub MCP server:** `gh` covers every read and is simpler to run headless.
- **PR/issue comments or a standing GitHub issue as output:** writing into PRs/issues needs write scopes and creates notification noise, which changes how people work.
- **LLM summarization:** would send ticket and PR titles to a model provider for no extra signal.

## 4. Prerequisites

| Item | Version / scope (least privilege) | Used for |
|---|---|---|
| GitHub Actions on the repo | `permissions:` in the workflow: `contents: read`, `pull-requests: read`, `checks: read`, `actions: read` (no write scope) | Listing open/merged PRs, their check results, default-branch runs |
| `gh` CLI | Preinstalled on GitHub-hosted runners (2.103.3 used locally); `GH_TOKEN` = the job's `github.token` | GitHub reads |
| Node.js | 20+ (24.14.1 used locally; preinstalled on `ubuntu-latest`) | Run `digest.mjs`; global `fetch` and `node --test` |
| Jira Cloud account for the digest | A **service/bot user** with *Browse projects* on the project only (read-only), plus an API token (id.atlassian.com > Security > API tokens) | `GET /rest/api/3/search/jql` |
| Repo secrets | `JIRA_USER_EMAIL`, `JIRA_API_TOKEN` (same names the "PR format" check already uses here, so a team that has ET-4 set up reuses them); optional `DIGEST_WEBHOOK_URL` | Jira auth; chat output |
| Repo variable | None required; Jira URL lives in `digest.config.json` | |
| Atlassian MCP (optional, ad hoc only) | OAuth 2.1 as the user; read tools only (`searchJiraIssuesUsingJql`) | Interactive/offline runs via `--jira-file` |

Org/admin notes: Actions must be allowed to run scheduled workflows; a token created by a regular user acts with that user's Jira permissions, so prefer a bot user.

## 5. Placement

In the adopting repo:

```
.github/workflows/sprint-health-digest.yml   # from this folder's workflow template
.github/sprint-digest/digest.mjs
.github/sprint-digest/digest-lib.mjs
.github/sprint-digest/digest.test.mjs
.github/sprint-digest/digest.config.json     # edit this one
```

Change one line in the workflow (this repo runs it straight from `usecases/`):

```yaml
env:
  DIGEST_DIR: .github/sprint-digest
```

Config (the only file teams edit):

```json
{
  "jira": {
    "baseUrl": "https://YOUR-SITE.atlassian.net",
    "projectKey": "YOUR_KEY",
    "jql": "project = {PROJECT} AND sprint in openSprints()",
    "fallbackJql": "project = {PROJECT} AND updated >= -14d"
  },
  "github": { "repo": "", "mergedLookbackDays": 14 },
  "thresholds": { "reviewWaitHours": 24, "stalePrDays": 5, "stuckTicketDays": 3 },
  "output": { "webhookEnv": "DIGEST_WEBHOOK_URL" }
}
```

`github.repo` empty means "the repo the workflow runs in". Add `.github/` coverage to CODEOWNERS (already the case here) so config changes are reviewed.

**Mapping to other stacks**

| Here | GitLab | Azure DevOps | Linear / other tracker |
|---|---|---|---|
| Actions schedule | scheduled pipeline | scheduled pipeline | unchanged |
| `gh` calls in `digest.mjs` | `glab` / REST (MRs, pipelines) | `az repos pr list` | unchanged |
| Jira REST in `loadJira()` | unchanged | unchanged | replace `loadJira()`; anything returning `[{key, fields:{summary,status:{name,statusCategory:{name}},assignee,updated}}]` works, as does `--jira-file` |
| Key matching `ET-123` in title/branch | same | same | change the key regex in `keysIn` |

The host/tracker swaps are **not verified**; only GitHub + Jira Cloud was exercised.

## 6. Setup steps (about 10 minutes)

1. Copy the files per Section 5 and set `DIGEST_DIR`.
2. Edit `digest.config.json`: Jira URL, project key, thresholds.
3. Create the Jira bot user (read-only), generate its API token, add `JIRA_USER_EMAIL` and `JIRA_API_TOKEN` as repo secrets. Optional: add `DIGEST_WEBHOOK_URL`.
4. Merge. The workflow is `workflow_dispatch` only; the cron line is commented out.
5. **Verify:** Actions tab > "Sprint health digest" > Run workflow. Open the job summary: it must show the scope line with your Jira issue count and open PR count. Compare against the board once by hand. Only then uncomment the `schedule:` block.

Local check without secrets: `node --test digest.test.mjs` (6 tests).

## 7. Tradeoffs, limits and security notes

- **Heuristics, not truth.** Ticket/PR linking relies on the key in PR title/branch. "Waiting on review" uses PR creation time, not review-request time, so a PR re-requested later may be over-reported.
- **No sprint field on this demo project**, so the default sprint JQL falls back to `updated >= -14d` (the fallback is triggered on HTTP 400). Boards with sprints use `openSprints()`.
- **Limits:** 100 open PRs, 100 merged PRs, 100 Jira issues per run (no pagination yet). Check-run state is read from the PR status rollup; a repo with required external statuses may report differently.
- **Secrets:** Jira token only in Actions secrets, read-only bot user, never in config or logs (the script never prints it). Rotate on staff changes. Fork PRs do not receive secrets.
- **Data leaving the org:** none by default (output stays in the Actions run, 14-day artifact). If you set a webhook, PR/ticket titles and assignee names go to that chat vendor; scope it to a team channel. No LLM or third-party service is involved.
- **Output visibility:** job summaries and artifacts are visible to anyone with read access to the repo; ticket titles from a private Jira project will appear there. Use a private repo or the webhook-only path if that matters.
- **Blast radius:** read-only tokens everywhere, 5-minute timeout, no writes. Worst case is a wrong or missing digest.

### Verification status (what I actually ran)

| Item | Status |
|---|---|
| Unit tests `node --test digest.test.mjs` | Passed 6/6 locally |
| `digest.mjs` end to end with live GitHub data (`gh`) and Jira data fetched via Atlassian MCP, passed with `--jira-file` | Ran once (below) |
| Jira REST path in `loadJira()` (token auth, JQL fallback) | **Not verified** (no API token available in this session) |
| Workflow run on GitHub Actions | **Not verified** (a `workflow_dispatch` workflow can only be triggered once it is on the default branch) |
| Webhook post | **Not verified** |
| GitLab/Azure/Linear mappings | **Not verified** |

**Real sample output** (2026-12-18, `rahulyadav129/ExpenseTracker2`, Jira project ET; 9 of the 17 ET issues were loaded, the most recent by update). This demo repo has no sprints and no open PRs, so the honest result is an all-clear; nothing was invented:

```
# Sprint health digest: rahulyadav129/ExpenseTracker2 / ET

_Generated 2026-12-18T06:31:50.627Z. Read-only; informs stand-up, changes nothing._
_Scope: 9 Jira issues (file et-issues.json); 0 open PRs; 15 PRs merged in the last 14 days._

Nothing is blocked or slipping against the configured thresholds.
```

The finding rules themselves are exercised by the unit tests on synthetic fixtures (clearly not real activity).

## 8. Likely panel questions

1. **Why not an AI agent with Atlassian + GitHub MCP on a schedule?** The questions are deterministic (age > N, status mismatch). Code is free, repeatable and testable; an agent adds cost, variance and an interactive OAuth step a headless runner cannot do. We use the MCP where it fits: ad hoc runs.
2. **Why is there no skill or instruction file?** There is nothing for a model to decide. Adding one "to look AI-native" would add a failure mode. If a team wants a narrative summary, a skill can consume `digest.md`.
3. **Does this change our process?** No. It only reads, posts no comments, moves no tickets, adds no meeting. Delete the workflow and nothing else changes.
4. **What access does it need, and what is the worst case?** Four read-only Actions scopes and a Jira bot with Browse-project permission only. Worst case: a stale or wrong report; it cannot write to GitHub or Jira.
5. **Does our data go to a third party?** No by default. Only if you configure a chat webhook, and then only titles/names to that vendor.
6. **How accurate is it? Will it cry wolf?** Thresholds are in config and conservative by default; it is advisory. Known weak spot: matching depends on the Jira key being in the PR title/branch, which this repo already enforces. Tune thresholds after the first sprint.
7. **How do we know it helps?** Compare time-to-first-review, stale PRs at sprint end and mismatches at review across two sprints (Section 1). We claim no numbers yet.
8. **Does it work for GitLab, Linear, etc.?** The structure (schedule, fetch, rules, render) carries over; only the two fetchers and the key regex change. Not verified on those stacks.
9. **Why Jira REST rather than the MCP you already configured?** Scheduled runs have no human to complete OAuth; a scoped API token for a bot user is the supported headless route. The MCP stays the interactive path.
10. **How long to adopt?** About 10 minutes: copy five files, set one path, edit one config, add two secrets, run it manually once.
