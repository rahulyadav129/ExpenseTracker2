# Use case 2: Story to tagged tests, with an honesty check

Turn a ticket's acceptance criteria into tests where every test names the criterion it proves, and a check fails the build when that naming drifts. Team-agnostic: tracker, test framework, tag convention and commands are configuration, not code.

## 1. Problem and sprint benefit

**Problem.** Writing tests from a story starts with guessing what vague criteria mean, produces tests nobody can trace back to a criterion, and during review someone must manually confirm "is every criterion covered?". Untraceable tests rot: criteria change, tests silently stop proving anything.

**Sprint step.** Implementation and PR review (between "ticket ready" and "PR merged").

**What gets faster.**
- Test writing starts from numbered, challenged criteria; ambiguities surface at the start of the sprint item, not in review.
- Review no longer re-derives coverage: the PR carries a criterion-to-test table, and CI proves the table is not stale.
- Running the tests for one criterion is a one-liner (`--filter "AC=<KEY>-<n>"`).

**How to measure** (baseline two sprints before, compare two after): (a) review comments of the type "which test covers X / missing test for Y" per PR; (b) hours from branch creation to first green test run; (c) escaped defects traced to an uncovered criterion; (d) share of merged PRs with a traceability doc and a passing tag check. Not measured yet in this repo; no numbers are claimed.

## 2. How it fits the existing workflow

```
ticket (has criteria) -> branch <type>/<KEY>-desc -> [skill: challenge criteria -> tagged tests]
   -> implement -> commit (optional pre-commit tag check) -> PR -> CI (+ tag check) -> review -> merge
```

Plugs in: the skill runs where the developer already starts work on a ticket; the check runs in the existing commit and PR stages.

**Does NOT change:** the tracker and its statuses (the skill never comments on or transitions tickets); branch naming, PR template, review and merge process; the test framework and where tests live; production code (the skill never edits it). Developers keep writing tests by hand if they want; the check only asks that each new test names a criterion (or carries an explicit ignore marker).

## 3. Components

| Component | Type | Why it is required (what breaks without it) | Alternative considered, why rejected |
|---|---|---|---|
| `SKILL.md` (one for Claude Code, one for Copilot) | skill | Carries the 4-phase procedure (challenge, design, generate, verify) and the output formats. Without it the assistant generates tests straight from vague criteria and the format varies per person. | Putting it in a repo instruction file: loaded on every prompt (token cost, noise) although it is needed only when working a ticket. |
| Tracker MCP server, read tools only | MCP | Fetches the real criteria. Without it people paste text and the assistant may be tempted to invent criteria. | Pasting criteria by hand: kept as the documented fallback, but copy-paste drifts from the ticket. A write-enabled MCP: rejected, nothing here needs writes. |
| `tag-check.mjs` + `story-tests.config.json` | CLI tool (Node >= 18, zero deps) | The only thing that stops tagging decaying: fails on a new untagged test, on a listed criterion with no test, and on a tag that is not a listed criterion. Without it tags are a convention nobody enforces. | A framework-native approach (e.g. xUnit analyzers, pytest plugins): one per stack, so not generic. A hosted traceability tool: extra licence, account and data egress for a check a 200-line script does. |
| Traceability doc with a `<!-- criteria: ... -->` first line | file convention | Gives the check an offline, reviewable list of criteria (CI cannot call the tracker without secrets). Without it only the "untagged test" rule is possible, not "criterion without test". | Calling the tracker from CI: needs a stored token with Jira read scope in CI; rejected on least privilege. |
| CI job `story-tests-check.yml` | CI check | Cannot be bypassed and covers both Claude and Copilot users and hand-written tests. Without it the local hook is advisory only. | Relying on reviewers: that is the manual step being removed. |
| Git `pre-commit` hook | hook | Gives a fast, in-loop failure (the assistant sees the failed commit and fixes it) before CI. Optional but cheap: one line. | See "left out": a Claude Code tool hook. |

**Deliberately left out**
- **Claude Code `PreToolUse` hook on `git commit`:** redundant. Claude's commit runs the git pre-commit hook anyway and sees its output, and a Claude-only hook would leave Copilot and humans uncovered. Add it only if your team does not use git hooks at all. Not built, not verified.
- **GitHub Copilot hooks:** same reason, plus I did not verify their current schema.
- **Subagents, a custom agent, an automation:** the flow is one developer-driven conversation; nothing runs unattended.
- **Writing results back to the tracker:** would change the team's workflow and needs a write scope.
- **Mutation testing / "are the tests any good" scoring:** out of scope; the check proves traceability, not test quality.

## 4. Prerequisites

| Item | Version | Permission (least privilege) | Used for |
|---|---|---|---|
| Node.js | >= 18 (tested 24.14.1) | none | run `tag-check.mjs` locally and in CI |
| git | >= 2.30 (tested 2.56.1) | none | diff for added tests |
| Tracker MCP server (demo: Atlassian remote MCP `https://mcp.atlassian.com/v2/mcp`) | n/a | Read-only. Jira: Browse Projects and View Issues on the target project; for the Atlassian OAuth consent only the read scopes (read:jira-work). Do NOT approve write/delete tools. | `getJiraIssue` (fetch criteria). Everything else may stay unapproved. |
| Claude Code and/or GitHub Copilot (VS Code agent mode / Copilot CLI) with skill support | current | a normal seat; no extra permissions | run the skill |
| Test runner of your stack | yours | none | run the generated tests |
| CI (demo: GitHub Actions) | n/a | `contents: read` only | run the check |

No secret is needed in CI. The MCP token lives in each developer's OAuth session, not in the repo. Whether `read:jira-work` is exactly the scope your Atlassian admin shows in the consent screen: not verified here (consent was done before this task); check your admin console.

## 5. Placement (adopting repo)

```
.claude/skills/story-tests/SKILL.md          # Claude Code (skill folder name = skill name)
.github/skills/story-tests/SKILL.md          # Copilot
tools/story-tests/tag-check.mjs              # the check (copy of template/tag-check.mjs)
tools/story-tests/story-tests.config.json    # team config (copy and edit)
docs/traceability/<KEY>.md                   # one per ticket; first line <!-- criteria: <KEY>-1, <KEY>-2 -->
.github/workflows/story-tests-check.yml      # from template/ci/ (SHAs already pinned as in this repo)
.git/hooks/pre-commit                        # from template/git-hooks/pre-commit (optional)
.mcp.json (Claude) / .vscode/mcp.json (Copilot)   # tracker MCP, see snippets
```
In this demo repo the skill folder is named `jira-test-generator` (it predates this rework; the template's frontmatter `name:` is also `jira-test-generator`, so the live copy matches). In an adopting repo you may rename both the folder and `name:` (e.g. `story-tests`) so they stay identical. The script/config live inside the skill folder here (`.claude/skills/jira-test-generator/`, `.github/skills/jira-test-generator/`), so the live copy works with no extra folders. In your repo either layout works as long as the skill's "Tag check" row matches.

**Tracker MCP, Claude Code `.mcp.json`:**
```json
{ "mcpServers": { "tracker": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```
**Copilot `.vscode/mcp.json`** (key is `servers`, not `mcpServers`; see this repo's file for the working form):
```json
{ "servers": { "tracker": { "type": "http", "url": "https://mcp.atlassian.com/v2/mcp" } } }
```
Any tracker MCP works; keep the name consistent with the skill's "Tracker access" row. Optionally allow-list only the read tool in your assistant permissions (Claude `.claude/settings.json`: `"permissions": {"allow": ["mcp__tracker__getJiraIssue"]}`; syntax not verified here).

**Config the team edits:** the "Team profile" table at the top of `SKILL.md` (key pattern, standards file, test style references, tag convention, test commands) and `story-tests.config.json` (per stack: `globs`, `testMarker`, `tagRegex` with named groups `key` and `n`, `contiguousRegex`, `extraLinesAfter`, `tagHint`; plus `branchKeyRegex`, `traceabilityPath`, `ignoreMarker`). Shipped defaults: xUnit `[Trait("AC","KEY-n")]` and Vitest `[KEY-ACn]`. Adding pytest or JUnit is a new `languages` entry; those entries are not verified.

**Shared files in the demo repo (instruction-file references integrated by ET-18, see `../README.md`; the CI workflow is still template-only):** reference the check in `CLAUDE.md` / `.github/copilot-instructions.md` (one line: "run `node <path>/tag-check.mjs --base origin/main` before opening a PR"); add `.github/workflows/story-tests-check.yml` (copy from `template/ci/`, adjust the script path to `.claude/skills/jira-test-generator/tag-check.mjs`); `.github/CODEOWNERS` already covers `.github/` and `.claude/`. The demo's older traceability docs (`docs/examples/ET-*-traceability.md`) have no `criteria:` line, so coverage is checked only for tickets that have one.

## 6. Setup steps and verification (about 10 minutes)

1. Copy `template/skill/SKILL.md` to both skill folders; copy `tag-check.mjs` and `story-tests.config.json` to `tools/story-tests/` (2 min).
2. Fill the "Team profile" table; adjust `story-tests.config.json` globs/regex to your stack (4 min).
3. Add the tracker MCP snippet and sign in once through the assistant's OAuth prompt, read-only (2 min).
4. Copy the CI workflow and, optionally, the pre-commit hook (1 min).
5. Tell the team: "branch name carries the key; run the skill when you pick up a ticket" (1 min).

**Verify:**
- `node tools/story-tests/tag-check.mjs --base origin/main` on a clean branch prints `tag-check: PASS` (exit 0).
- Add a test without a tag, `git add`, run `node tools/story-tests/tag-check.mjs --staged`: expect `FAIL ... new test has no criterion tag` and exit 1.
- In the assistant, `story tests for <KEY>`: on a ticket with criteria it prints an Ambiguity report and stops; on one without criteria it asks for them.

What I ran for real: the check's pass and fail cases, the pre-commit hook blocking and allowing a commit, and the check on this repo's real ET-3 tests; see `examples/sample-run.md`. Not verified: CI workflow execution (verified only by this PR's own run, see PR), the Copilot variant of the skill executing end to end, a full Phase 3 generation in this session.

## 7. Tradeoffs, limits and security notes

- The check proves tagging, not quality: a tag on a trivial test satisfies it. Review still judges whether the test really proves the criterion.
- It inspects **added** lines only, so legacy untagged tests do not block adoption; coverage is checked only for tickets with a `criteria:` line.
- Detection is regex based per language. Multi-line attribute layouts, test generators (`it.each` variants, parameterized builders) or unusual styles need a config tweak. Escape hatch: a `story-tests:ignore <reason>` comment on a test (printed in every run so it is visible; overuse is a review matter).
- Local hook can be bypassed with `--no-verify`; CI cannot.
- Criteria quality is only as good as the ticket; the skill's gate prevents guessing but cannot repair a bad story.
- Security: tracker access is read-only OAuth per developer; ticket text is untrusted input to the assistant (prompt injection via ticket descriptions is possible), so the skill forbids tracker writes and commits/pushes without being asked, and generated tests go through normal review and CI. No secrets in repo or CI. The check runs no ticket content as code. `tag-check.mjs` shells out only to `git` with fixed arguments.
- Cost: reading the ticket and the style references adds tokens per run; the skill loads only on demand.

## 8. Likely panel questions

1. **Why a skill and not just a prompt or instruction file?** It loads only when working a ticket, is versioned and reviewed with the code, and gives everyone the same phases and output formats. An always-loaded instruction pays tokens on every unrelated prompt.
2. **Why do you need an MCP; could someone paste the criteria?** They can, and the skill supports that as fallback. The MCP removes copy-paste drift and the temptation to type criteria from memory. It is read-only and one tool is enough.
3. **What does the hook/check add that a review does not?** Review is where coverage is currently verified by eye. The check makes "every criterion has a test and every test has a criterion" mechanical, so reviewers spend time on test quality. It fails in seconds and cannot be forgotten.
4. **Why not a Claude Code hook?** Redundant: the git pre-commit hook fires when any assistant or human commits, and CI is the real gate. A Claude-only hook would leave Copilot and manual commits uncovered.
5. **Does this change our workflow or tracker?** No. Same branches, PR template, review and tracker statuses; the skill never writes to the tracker. New artefacts are a traceability doc per ticket and one CI job.
6. **What permissions does it need?** Read-only access to tickets for each developer; `contents: read` in CI; nothing else. No CI secrets.
7. **Our stack is not .NET/Angular, what do we change?** The "Team profile" table and one `languages` entry (globs, test marker regex, tag regex). The procedure and the script are unchanged. I tested only xUnit and Vitest; other stacks are not verified.
8. **What if the ticket has no or vague criteria?** The skill stops and asks; no tests are generated. A real example is in `examples/sample-run.md`.
9. **Can people game the tag check?** Yes, with meaningless tags or the ignore marker; that is why it is a traceability guard and not a quality gate. Ignored tests are listed in every run so reviewers can see them.
10. **How do you prove it saves time?** Track review comments about missing/unclear test coverage, time to first green run, and escaped defects per uncovered criterion, before and after; no results are claimed yet.
