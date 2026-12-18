# UC1: PR readiness gate

A generic, team-agnostic pre-review check. Before a human reviewer is asked, one command gives an evidence-based verdict: do the changes meet the ticket's acceptance criteria, follow the team standards, have passing tests, and carry a correct PR description.

Status legend used below: **verified** = I ran it in this repo (ExpenseTracker2) on 2026-12-18; **not verified** = reasoned or documented, not run.

## 1. Problem and sprint benefit

**Problem.** Reviewers spend their first pass on things a machine can check: missing tests, a PR that does not match its ticket, standards violations, an empty "How tested" section. Each such finding costs a review round-trip (hours to a day of wait time).

**Sprint step it speeds up:** "In review". The author runs the gate at the end of "In progress", fixes the mechanical findings, and the reviewer's first pass starts at design and logic.

**How to measure** (all from data teams already have, no new tooling):
- Review rounds per PR (count of "changes requested" reviews). Expect fewer.
- Time from "PR opened" to "approved". Expect shorter.
- Share of PRs with a failing PR-format check on first push. Expect near zero.
- Baseline: take the last 10 merged PRs before adoption, compare with the first 10 after. No improvement figure is claimed here; none was measured.

## 2. How it fits the existing workflow

```
branch -> code + tests -> [run readiness gate] -> open PR -> [PR-format CI] -> human review -> merge
                              ^ new, advisory          ^ optional, exists in most teams
```

It plugs in **between "code done" and "PR opened"**, and again before requesting re-review.

**What does NOT change:** branching, ticket flow, PR template, reviewers, approval rules, merge process, CI pipeline. The gate is read-only and advisory: it never commits, pushes, comments, transitions tickets, or blocks a merge. Humans still review and approve.

## 3. Components

| Component | Type | Why it is required (what breaks without it) | Alternative considered, why rejected |
|---|---|---|---|
| `pr-readiness-review/SKILL.md` (Claude: `.claude/skills/`, Copilot: `.github/skills/`) | skill | It is the gate: the fixed procedure and fixed output format. Without it every engineer prompts ad hoc and gets inconsistent checks (which of AC / standards / tests / description got checked varies). | A copy-pasted prompt in a wiki: not versioned with the repo, not discoverable by the agent, drifts. Rejected. |
| `pr-readiness-review/config.md` | config file (read by the skill) | Holds every team-specific value (base branch, tracker, key pattern, URL, standards paths, test commands) in one place. Without it, adopters edit the skill itself and lose upgrades, or values stay hard-coded. | Env vars: invisible to Copilot, not reviewable in a PR. Editing SKILL.md directly: mixes procedure and config. Rejected. |
| Standards file(s) (`CLAUDE.md` / `.github/copilot-instructions.md`) | instruction file | The "standards" check needs written rules to check against; without them the skill can only report generic opinions. **Not created by this use case**: the team already has one, and the config points to it. If a team has none, the skill still works but step 3 reports "no standards configured". | Embedding standards inside the skill: duplicates the file the agent already loads, goes stale. Rejected. |
| Atlassian MCP (`atlassian`, read-only use) | MCP | Only source of the acceptance criteria. See the evidence in 3.1. Without it the skill falls back to "paste the criteria", which still works but is manual. | `curl` + API token in a script: we then own token storage and Jira JSON parsing. Rejected (see 3.1). |
| `git` | CLI tool | Diff, log, branch name. Without it nothing can be reviewed. | None; the gate runs on a local checkout. |
| `gh` CLI (optional) | CLI tool | Only for reviewing a PR number that is not checked out. Local branch review works without it. | GitHub MCP: see 3.2. |
| `pr-format.yml` + `validate-pr.mjs` | CI check (optional backstop) | The skill is advisory and can be skipped; the format of title, branch and description is mechanical and only enforceable by CI. Evidence in 3.3. | A hook (3.4): local, bypassable, Claude-only. Rejected. |

### 3.1 Evidence: is the Atlassian (tracker) connector needed for acceptance criteria?

Short answer: **yes, for automatic criteria checking; no, for the gate to run at all.**

- **Verified:** ET-3's acceptance criteria were fetched with the Atlassian MCP `getJiraIssue` (read-only): four numbered criteria were returned from the ticket description.
- **Verified:** the merged PR #13 for ET-3 does **not** contain those criteria. Its body has Summary / Changes / How tested / Risks / Rollback and the Jira link only (`gh pr view 13 --json body`). The diff also does not contain them (the later-added `docs/examples/ET-3-traceability.md` lists them, but that is a post-hoc copy, not a source teams will have). So **GitHub alone cannot supply the criteria**; the source of truth is the tracker.
- **Verified:** without the tracker, the skill's defined fallback is to ask the user to paste the criteria. It never infers them (rule in SKILL.md). So the connector is a speed-up (no copy-paste, no stale paste), not a hard dependency.
- **Verdict:** keep it for Jira teams; use `github-issues` (via `gh issue view`, no extra MCP) or `none` (paste) for others. Set in `config.md`.

### 3.2 Evidence: is a GitHub connector needed?

**No.**
- **Verified:** `git diff <base>...HEAD`, `git log`, and `gh pr diff 13 --name-only` / `gh pr view 13 --json body,headRefName` returned everything the skill needs (changed files, branch name, PR body) without any GitHub MCP server.
- **Verified:** the GitHub MCP server is not configured in this repo's `.mcp.json` / `.vscode/mcp.json`, and the review ran without it.
- Cost of adding it: a second credential, a larger tool surface (write tools included) for a read-only task. Rejected. (Copilot's built-in GitHub access in the IDE needs no setup either.)

### 3.3 Evidence: is the CI check needed alongside the skill?

- **Verified:** `validate-pr.mjs` run on the real PR #13 body: `PR format OK (Jira ET-3).` Run on a body with a one-line Summary and no other sections: 5 errors (short Summary, 4 missing sections). So CI catches format reliably and deterministically.
- **Verified:** CI cannot judge acceptance criteria, test adequacy or standards (the validator only reads title, branch and body text). The skill cannot guarantee enforcement (it is run voluntarily). Each covers what the other cannot, so both stay; but the CI check is **optional** for teams that already have one.
- **Verified:** the generic validator's 12 unit tests pass (`node --test`), including custom key pattern, custom sections, and no-tracker-URL mode.

### 3.4 Left out deliberately

| Candidate | Decision and reason |
|---|---|
| Hooks (e.g. Claude Code `PreToolUse` on `gh pr create`, git `pre-push`) | **Left out.** Would change the workflow (forces a gate on every push/PR, slows every run, can annoy), works only in Claude Code, and duplicates what CI already enforces for format. **Not verified** (not tried); reason is design-based. Reconsider if the team wants a hard local gate. (UC4 and UC2 ship optional git hooks for their own deterministic checks; that is a different, narrower case. See `../README.md`.) |
| GitHub MCP server | Left out: evidence in 3.2. |
| Automation / scheduled agent that comments on PRs | Left out: write access to PRs, noisy, and changes the workflow into bot-driven review. |
| Separate standards MCP / RAG | Left out: standards are one small file; no need for retrieval. |
| Auto-fix / auto-commit | Left out: the gate is read-only by rule. |
| Jira write-back (comments, transitions) | Left out: no write scope needed. In this repo the existing `link-jira.mjs` CI step does the PR-to-ticket link with a token; it is not part of the generic UC1 and is not shipped here. |

## 4. Prerequisites

| Item | Version / detail | Permission (least privilege) | Read/write | Used for |
|---|---|---|---|---|
| `git` | 2.x (2.56.1 used here) | Local repo read | read | diff, log, branch name |
| `gh` CLI (optional) | 2.x (2.103.3 used here); `gh auth login` | Read of the repo and its PRs: fine-grained token "Contents: read, Pull requests: read, Metadata: read" or an account with repo read. Reading a public repo PR worked with an account that has no write access (verified). Exact fine-grained scope names for private repos: not verified. | read | `gh pr diff/view` of PRs not checked out |
| Atlassian MCP (`https://mcp.atlassian.com/v2/mcp`) | Remote HTTP MCP, OAuth in browser on first use | Jira **read** only (browse project, view issues). Minimum OAuth scope believed to be `read:jira-work`; consent-screen scope names: not verified. Do not grant write/admin. | read | fetch ticket summary and acceptance criteria |
| Atlassian account | Member of the Jira site with Browse permission on the project | Browse Projects | read | identity for the MCP |
| Test toolchain | whatever `config.md` lists (here: .NET SDK, Node 24 + `npx ng`) | none | n/a | run the tests the skill reports |
| Claude Code **or** GitHub Copilot (VS Code agent mode / Copilot CLI) | one with skills + MCP support | normal user seat | n/a | runs the skill. Copilot loading of `.github/skills/` in your client version: not verified here. |
| CI (optional) | GitHub Actions, Node 24 | workflow `permissions: contents: read` only; repo variables `TRACKER_BASE_URL`, optional `KEY_PATTERN` | read | PR-format check |

No secrets are stored in any file. The Atlassian MCP uses interactive OAuth.

## 5. Placement

Source templates live in `usecases/01-pr-readiness-gate/template/`. Copy to the **adopting repo root**:

| Tool | Copy from `template/...` | To (in adopting repo) |
|---|---|---|
| Claude Code | `claude/.claude/skills/pr-readiness-review/{SKILL.md,config.md}` | `.claude/skills/pr-readiness-review/` |
| Claude Code | `claude/.mcp.json` (merge if one exists) | `.mcp.json` |
| GitHub Copilot | `copilot/.github/skills/pr-readiness-review/{SKILL.md,config.md}` | `.github/skills/pr-readiness-review/` |
| GitHub Copilot | `copilot/.vscode/mcp.json` (merge if one exists) | `.vscode/mcp.json` |
| CI (optional) | `ci/.github/workflows/pr-format.yml`, `ci/.github/scripts/validate-pr.mjs`, `validate-pr.test.mjs` | same paths |

The two `SKILL.md` files are byte-identical on purpose; only `config.md` differs (Copilot lists `.github/copilot-instructions.md` + `.github/instructions/*`, Claude lists `CLAUDE.md`).

`.vscode/mcp.json` is gitignored in this demo repo (the template copy was force-added); in your repo make sure `.vscode/mcp.json` is committed or ignored per team preference.

**Config snippets**

Claude Code `.mcp.json`:
```json
{ "mcpServers": { "atlassian": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```
GitHub Copilot `.vscode/mcp.json`:
```json
{ "servers": { "atlassian": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```
`config.md` (the one file you edit): see `template/*/.../config.md`. Key rows: base branch, tracker (`jira|github-issues|none`), key pattern, base URL, standards files, test commands per path glob.

**Shared files (integrated later by ET-18, see `../README.md`):** `CLAUDE.md` / `.github/copilot-instructions.md` should keep one line pointing at the skill ("Run `pr-readiness-review` before requesting review"); they already do. Add `usecases/` and the skill `config.md` to CODEOWNERS if the team wants config changes reviewed (`.github/` is already covered).

In this repo the live copies (`.claude/skills/pr-readiness-review/`, `.github/skills/pr-readiness-review/`) are the generic skill plus a `config.md` filled with this project's values (ET key pattern, .NET/Angular commands). The old `pr-format.yml` remains the live CI and was not modified.

## 6. Setup steps (about 10 minutes)

1. Copy the files per section 5 (2 min).
2. Edit `config.md`: base branch, tracker, key pattern, URL, standards paths, test commands (4 min).
3. Jira teams: open Claude Code / Copilot, approve the Atlassian MCP browser login once (2 min). Others: set Tracker to `github-issues` or `none`.
4. Optional CI: add the workflow, set repo variable `TRACKER_BASE_URL` (2 min).

**Verification**
1. On a branch whose name has a ticket key, ask: "Run the pr-readiness-review skill on this branch."
2. Pass if the output has all sections (Verdict, Ticket, Acceptance criteria with `file:line`, Findings, Test gaps, Test run, Draft PR description) and the ticket summary matches the tracker.
3. Negative check: rename the branch without a key; the verdict must be NOT READY and criteria must be requested, not invented.
4. CI: `node --test ".github/scripts/*.test.mjs"` must pass (12/12 verified here).

## 7. Tradeoffs, limits, security

- **Advisory, LLM-based.** Findings can be wrong or incomplete; the rules force a `file:line` per finding and "Unverifiable" instead of guessing, but a human still reviews. Not a replacement for review.
- **Real run (sample below) was executed by the agent following the skill's steps manually**, not through a skill-loader invocation; a loader-based invocation in Claude Code and Copilot is **not verified**. The frontend tests (`ng test`) were **not run**; only `dotnet test`.
- **Prompt injection:** ticket and PR text are untrusted input. The skill is read-only and says to treat them as data; the Atlassian MCP is used read-only, so the blast radius is small. Do not grant the MCP write scopes.
- **Data egress:** ticket text and diff go to the AI provider the team already uses; check that this is allowed for your repos.
- **Cost/latency:** one agent run plus the test run; minutes.
- **CI security:** PR text is passed via env vars, never interpolated into shell; actions pinned to commit SHAs; `contents: read` only.
- Coverage limit: criteria are only as good as the ticket; vague criteria give "Unverifiable". Pair with a story-quality check upstream if that is a problem.

## 8. Likely panel questions

1. **Why not just use the CI check?** CI verified catching format (5 errors on a bad body) but only reads title/branch/body text; it cannot see acceptance criteria, tests or standards. The skill covers those; CI enforces what the skill cannot (it is voluntary).
2. **Do we need a GitHub connector?** No. `git` plus optional `gh` returned diff, branch, and PR body in my run. A GitHub MCP adds a credential and write-capable tools for a read-only job.
3. **Do we need the Atlassian connector?** For automatic criteria checking, yes: PR #13's body and diff did not contain the criteria; only the ticket did. Without it the skill asks you to paste them and still runs. It is read-only.
4. **Why no hook?** A hook makes the gate mandatory and local, which changes the workflow, is Claude-only and bypassable, and CI already enforces the mechanical part. Not tried; decision is design-based.
5. **How is this generic?** The skill has no project keys, stacks or company names (grep for `ET-`, `dotnet`, `Angular`, `CLAUDE`, the Jira site name found only the generic `jira` tracker option); everything team-specific is in `config.md`. It works here with this repo's values filled in.
6. **What if the AI is wrong?** It is advisory and read-only; every finding needs `file:line`; unknowns are reported as "Unverifiable"/"not run". Humans keep approval.
7. **What permissions and security risk?** Git/gh read, Jira browse read. No secrets in files. Untrusted ticket text could carry injected instructions, mitigated by read-only tools.
8. **How do you prove it speeds up the sprint?** Review rounds and PR-open-to-approve time over 10 PRs before and after. No improvement has been measured yet; I do not claim one.
9. **Claude and Copilot differ?** Only in where files and MCP config live; the SKILL.md is identical. Copilot-side loading was not verified in a client here.

## Sample output (real run on merged PR #13, ET-3; base `b3660f4^1`, head `b3660f4^2`)

Criteria fetched from Jira ET-3 via Atlassian MCP. Tests: `dotnet test` on the checkout containing the merge: Passed 44, Failed 0. `ng test` not run.

```
Verdict: READY WITH COMMENTS
Ticket: ET-3 Prevent future-dated expenses

Acceptance criteria
- [Met] POST and PUT return 400 when date is later than today (UTC): src/ExpenseTracker.Api/Endpoints/ExpenseEndpoints.cs:131-133 (shared ValidateAsync used by POST and PUT); tests ExpenseEndpointTests.cs:154, 182
- [Met] Today's date is accepted: ExpenseEndpoints.cs:131 uses `>` not `>=`; tests ExpenseEndpointTests.cs:144, 169
- [Met] Angular date input has max of today: web/src/app/expenses/expense-list.html:9 `[max]="today"`; spec expense-list.spec.ts:135
- [Met] Integration tests cover yesterday, today, tomorrow: ExpenseEndpointTests.cs:140-182 (theory offsets + tomorrow cases)

Findings
- [Minor] ExpenseEndpoints.cs:131: "today" is computed from DateTime.UtcNow, so users far from UTC may be blocked near midnight -> already disclosed in the PR Risks; acceptable per AC ("today (UTC)").

Test gaps
- Midnight UTC boundary is not tested (clock-dependent): inject a clock if flakiness appears.

Test run: dotnet test: 44 passed, 0 failed. ng test: not run (not executed in this review).

Draft PR description: (matches the existing PR #13 body; format check on it: "PR format OK (Jira ET-3).")
```
