# UC4: Architecture guard (verify changes against recorded decisions)

Ticket: [ET-15](https://rahul-ai-demo.atlassian.net/browse/ET-15). Stack-agnostic: the ADR format, checker, skill, hook and CI job work for any language. This repo's `docs/decisions/` (8 ADRs, .NET + Angular) is only the worked example.

## 1. Problem and sprint benefit

**Problem.** Architecture decisions live in people's heads or in a wiki nobody reads. Violations (money as `double`, HTTP calls in components, routes in the wrong file) are caught late, in human code review, or never. Reviewers spend their attention on rules a machine can check.

**What gets faster / which sprint step.** The *code review and rework* step. Mechanical violations are stopped before the PR exists (pre-push, under 1 s) and again in CI; the reviewer only sees structural questions, already listed with `file:line` by the skill. No extra step is added.

**How to measure** (compare the 2 sprints before vs after adoption):
- Review comments tagged "architecture/convention" per PR (target: down).
- Review round-trips per PR and PR open-to-merge time (target: down).
- Guard findings per PR and "overridden" count (`adr-allow` markers). A rule overridden more than twice is wrong: fix or delete it.

## 2. How it fits the existing workflow

Plugs in at three existing moments: `git push` (hook), the PR's CI run (one more check), and "before requesting review" (run the skill on demand).

**Does NOT change:** branching, PR template, Jira flow, the reviewers, the CI you already have, or who decides architecture. Nobody has to learn a new tool to write code. Only people who write ADRs follow the template. Existing violations are never reported (added lines only), so adoption does not block current work.

## 3. Components

| Component | Type | Why it is required (what breaks without it) | Alternative considered and why rejected |
|---|---|---|---|
| `docs/decisions/ADR-*.md` using `templates/ADR-TEMPLATE.md` | instruction / knowledge file | Without a recorded, checkable statement there is nothing to verify against; the LLM would invent rules. The "A change deviates if" section and optional `adr-check` block make each decision testable. | Wiki/Confluence pages: not in the repo, not versioned with code, not readable offline by the CLI/CI. Free-form ADRs: not checkable. |
| `tools/architecture-guard/adr-check.mjs` | CLI tool (Node, zero dependencies) | The cheap, deterministic, free check for mechanically checkable ADRs. Without it every check costs LLM tokens, is non-deterministic and cannot run in a hook or CI. | ArchUnit / dependency-cruiser / ESLint rules: excellent but stack-specific, so not generic; keep using them where you have them (an ADR can point to them). Grep one-liners in the hook: no path scoping, no exceptions, no line numbers, not reusable. |
| `architecture-verification` SKILL.md | skill (Claude Code `.claude/skills/`, Copilot `.github/skills/`) | Regex cannot judge layering, missing tests, "DTOs not entities". Without the skill those decisions are only checked if the reviewer remembers them. It also writes the report with `file:line` evidence and proposes new ADRs. | Putting the rules in the instruction file only: no workflow, no evidence format, no severity model. Custom agent: heavier to install, no benefit over a skill here. |
| `.githooks/pre-push` | hook (git, tool-agnostic) | Fastest feedback: failure before the PR exists. Works regardless of whether the dev uses Claude, Copilot or neither. | Claude Code `PreToolUse` hook on `git push`: only fires for Claude sessions, so it is bypassed by everyone else. Pre-commit: runs too often, slows the inner loop. |
| `.github/workflows/architecture-guard.yml` | CI check | The hook is local and skippable (`--no-verify`, fresh clone without hooks). CI is the backstop that cannot be bypassed and is where the result is visible on the PR. | Only the hook: bypassable. LLM in CI: needs an API secret, costs money per push, non-deterministic, so it would flake and block merges unpredictably. |
| Repo instruction file (`CLAUDE.md` / `.github/copilot-instructions.md`) | instruction file (existing) | One line pointing at `docs/decisions/` so the agent writing code knows the ADRs exist (prevention, before verification). | New dedicated file: the existing file is already loaded; adding another is noise. |

**Deliberately left out (and why):**
- **MCP server (Jira/GitHub/Confluence).** Everything needed is in the repo and git. An MCP would add credentials and a failure mode for no gain. If your ADRs live in Confluence, export them into the repo instead of connecting an MCP at check time.
- **LLM in CI / automation.** Cost, secret handling, flaky verdicts, noise. The skill stays human-triggered and advisory.
- **Auto-fix or PR comments bot.** The skill is read-only; a bot posting comments is the fastest way to get the guard muted.
- **Claude-specific hook.** See table; the git hook covers all tools.

**False-positive approach (adoption killer #1):** (1) rules run on **added lines only**; (2) every rule is **scoped by path** with explicit `except` globs for known exemptions; (3) only **Accepted** ADRs are enforced; (4) justified exceptions are allowed in code with a mandatory reason (`adr-allow: ADR-001 vendor API`), visible in review; (5) rules are validated against 3 past merges before acceptance (see `templates/WRITING-CHECKABLE-DECISIONS.md`); (6) the skill must cite `file:line` for every finding, uses lower severity when unsure, and never reports pre-existing code.

## 4. Prerequisites

| Item | Version | Used for | Permissions (least privilege) |
|---|---|---|---|
| Git | any recent (tested 2.56) | diff for the checker/skill/hook | none beyond clone. Read-only. |
| Node.js | 18+ (tested 24.14.1) | runs `adr-check.mjs` (no `npm install`) | none. If your team has no Node, port the ~150-line script to Python/Go; the ADR format is the contract. |
| Claude Code **or** GitHub Copilot (CLI / agent mode) | any version that loads Agent Skills (`SKILL.md`) | runs the skill on demand | Allow read-only git: see snippet below. No write tools needed. |
| GitHub Actions | runner `ubuntu-latest` (Node preinstalled) | CI check | workflow `permissions: contents: read` only. No secrets. |
| MCP servers / Jira / Confluence / API keys | **none** | n/a | n/a |

Repo-side: someone with rights to merge changes to `.github/` (CODEOWNERS in this repo covers `.github/`, `.claude/`).

## 5. Placement (adopting repo)

```
docs/decisions/ADR-001-<slug>.md        # from templates/ADR-TEMPLATE.md (all stacks)
tools/architecture-guard/adr-check.mjs  # copy tools/adr-check.mjs
tools/architecture-guard/adr-check.test.mjs   # optional, keeps the checker tested
.githooks/pre-push                      # copy hooks/pre-push; chmod +x
.github/workflows/architecture-guard.yml      # copy ci/architecture-guard.yml
.claude/skills/architecture-verification/SKILL.md   # Claude Code (copy skill/SKILL.md)
.github/skills/architecture-verification/SKILL.md   # GitHub Copilot (same file)
```

**Claude Code** `.claude/settings.json` (merge into existing `permissions.allow`; read-only commands only):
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

**GitHub Copilot:** the skill file at `.github/skills/architecture-verification/SKILL.md` is enough; the CLI asks per command, so allow the same three commands when prompted (or `--allow-tool 'shell(git diff)' --allow-tool 'shell(git log)' --allow-tool 'shell(node)'`: not verified for every Copilot surface).

**Instruction file** (add one line to `CLAUDE.md` / `.github/copilot-instructions.md`): 
`Architecture decisions are in docs/decisions/. Follow Accepted ADRs; run the architecture-verification skill before requesting review.`

**Git hook activation** (once per clone; put it in your onboarding script): `git config core.hooksPath .githooks`

**Shared files this use case needs changed** (the instruction-file line was integrated by ET-18, see `../README.md`; the permissions snippet and the workflow remain opt-in): the instruction-file line above, `.claude/settings.json` permissions, and the new workflow file in `.github/workflows/` (snippet in `ci/architecture-guard.yml`). In this demo repo the script lives under `usecases/04-architecture-guard/tools/`; in an adopting repo use `tools/architecture-guard/` as shown.

**ADR block format** (put in the ADR; template explains it):
````
```adr-check
forbid: \b(double|float)\b          # JavaScript regex, tested against each ADDED line
paths: src/**/Models/*.cs           # comma-separated globs (** supported)
except: src/**/Generated/*.cs       # optional
message: money must be decimal (ADR-001)
```
````

## 6. Setup (about 10 minutes) and verification

1. Copy the files per section 5 (2 min).
2. Write or reuse 3-5 ADRs from the template; add an `adr-check` block only to the mechanical ones (5 min). Set `Status: Accepted`.
3. `git config core.hooksPath .githooks` and add the workflow (2 min).
4. **Verify:**
   - `node tools/architecture-guard/adr-check.mjs --list` prints your rules.
   - `node tools/architecture-guard/adr-check.mjs --range <old-merge>^1..<old-merge>` on 3 past merges: expect `OK` (no false positives).
   - Add one deliberate violation on a scratch branch and `git push`: expect exit 1 with `file:line`.
   - In the agent: "Run architecture-verification on `<merge sha>`": expect the verdict format in `examples/sample-output.md`.
   - Checker unit tests: `node --test tools/architecture-guard/adr-check.test.mjs`.

Verified in this repo: the checker, its tests (4/4), the pre-push hook (one pass, one deliberate-violation fail with 3 findings) and the skill on ET-3 (`examples/sample-output.md`). **Not verified:** the GitHub Actions workflow (not added to `.github/workflows/` in this PR by scope rule; same command as the verified hook), Copilot surfaces other than the shared `SKILL.md` format, Linux/macOS execution of the hook (verified with Git-for-Windows `sh`).

## 7. Tradeoffs, limits and security

- Regex rules are blunt: they miss violations written unusually (by design: miss rather than cry wolf) and cannot see structure. The skill covers the gap but is an LLM: advisory, can miss or over-report; hence it is never a required check.
- Rules only see added lines: a violation introduced by *moving* code is seen only as an add (fine); one introduced by changing a *non-added* line's meaning is not.
- Only text diffs are scanned; renames without edits are ignored.
- Decisions need upkeep: a stale `Accepted` ADR produces wrong findings. Supersede, do not leave drift.
- Hook can be bypassed with `--no-verify`; CI is the enforcement point. `adr-allow` can be abused: reviewers see it in the diff, and you can count it (see metrics).
- **Security:** the checker is read-only, makes no network calls, runs no repo code, and compiles regexes from ADRs (a pathological regex can only slow itself, and ADRs are reviewed code owned by CODEOWNERS). The workflow uses `contents: read`, no secrets, and a SHA-pinned action. The skill never writes. ADR/diff content is sent to the model only when someone runs the skill, under the team's existing Claude/Copilot data policy. Protect `docs/decisions/` and `tools/architecture-guard/` with CODEOWNERS so rules cannot be weakened unreviewed.
- Demo-repo note: ADR check blocks were added to ADR-001, -002, -004, -006 and -008 in `docs/decisions/` (the minimum needed for the checker to work here); ADR-003, -005, -007 stay judgement-only on purpose.

## 8. Likely panel questions

1. **Why not just let the LLM review everything?** Cost, latency and non-determinism. A regex is free, instant and identical every time, so it can gate a push and a CI job. The LLM is reserved for what regex cannot see and is advisory, never a gate.
2. **Why no MCP server? Isn't that the point of the exercise?** Nothing here needs external data: decisions and diffs are in git. An MCP would add credentials and an outage mode. We include only components whose absence breaks the use case; the table says what breaks.
3. **How do you avoid false positives?** Added lines only, path scoping with explicit exemptions, Accepted-only, mandatory-reason `adr-allow`, rules back-tested on past merges, and citation-required skill output with severity downgrade when unsure. A rule overridden repeatedly gets deleted.
4. **Our team uses Java/Python/Go. Does it work?** Yes: the ADR format and the checker are language-neutral (regex + globs on diffs). Only Node is needed to run the script; the example regexes are .NET/Angular, the template and guide are not.
5. **What if someone uses `--no-verify` or has no hook?** CI runs the same command on the PR, so merge is blocked (if the check is marked required). The hook is for speed, CI is for enforcement.
6. **Does this change our workflow?** No new step or approval. It moves feedback earlier (push) and removes repeated review comments. Existing code is not flagged.
7. **What permissions are needed?** Read-only git, Node execution, and `contents: read` in CI. No tokens, no secrets, no write access, no MCP scopes.
8. **How do you know it actually works?** It was run: unit tests 4/4, clean pass on ET-2 and ET-3 merges, a deliberate violation producing 3 `file:line` findings with exit 1, and the skill report on ET-3. What was not run is listed in section 6.
9. **Who maintains the rules?** The ADR authors via normal PRs; CODEOWNERS on `docs/decisions/` and the checker. Superseding an ADR automatically stops enforcement of the old one.
10. **How is this different from a linter?** Linters are stack-specific and encode style; this binds checks to *recorded decisions* (with the "why" and the owner) across stacks, and adds a judgement layer. Use your linter/ArchUnit where it exists and reference it from the ADR.
