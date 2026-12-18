---
name: architecture-verification
description: Checks a branch, PR or merged change against the repo's recorded architecture decisions (ADRs, instruction files) and reports each deviation with file:line evidence. Runs the cheap deterministic ADR checker first, then judges only the decisions a regex cannot. Use when asked whether a change follows the architecture, to verify a PR against decision records, or before requesting review of structural changes.
---

# Architecture Verification

Compare a change's diff with the recorded architecture decisions and report deviations. Read-only: never edit code, commit, push, merge, or comment on the PR or ticket unless the user asks. Stack-agnostic: everything comes from the repo's own decision records.

## Inputs
- Diff: `git diff <base>...HEAD` (base defaults to `origin/main`, else `main`; use the user's base if given). For an already merged change use its range, e.g. `git diff <sha>^1..<sha>`. Also read `git log <base>..HEAD --oneline`.
- Decisions: `ADR-*.md` in the decisions directory (default `docs/decisions/`; also look for `docs/adr/` or `doc/architecture/decisions/` if the default is missing), plus the repo instruction files that exist (`CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`, `.github/instructions/*.md`) and any ticket decision tables referenced from the diff or branch.
- If no decision records exist, say so, fall back to the instruction files only (label them as such), and do not invent decisions.

## Steps
1. **Deterministic pass first.** Locate `adr-check.mjs` (conventionally `tools/architecture-guard/adr-check.mjs`; search the repo if not there) and run `node <path>/adr-check.mjs --base <base>` (or `--range <a..b>`). Its findings are facts about added lines: report them as Blockers with the printed `file:line`, do not re-derive them. If it cannot be found or Node is unavailable, skip this step and say so under Not verified.
2. **Scope**: list changed source and test files. Ignore generated files, lock files, migration output and docs.
3. **Judgement pass**: only for `Accepted` decisions that have no `adr-check` block, or whose "A change deviates if" cannot be a regex (structure, layering, missing tests, boundaries). Read the code around each hunk, not just the diff lines, so documented exemptions are not reported.
4. **Record deviations**: decision ID, `file:line` in the changed code, what the code does, the concrete fix.
5. **Record conformance**: decisions the change touched and followed (with `file:line`), and decisions that did not apply.
6. **Proposed ADR**: a new structural pattern no decision covers (new layer, new library for HTTP/persistence/messaging, new cross-cutting convention) is an Observation with a suggested ADR, never a deviation.
7. Do not run build or tests unless asked; this skill judges design, not behaviour.

## Output format
```
Verdict: READY | READY WITH COMMENTS | NOT READY
Change: <branch or range> (<n> files checked)
Decisions checked: <ADR-001, ...>
Deterministic pass: <OK | n violations | not run>

Deviations
- [Blocker|Major|Minor] <ADR-0NN> <file:line>: <what the code does> -> <fix>

Conforms
- <ADR-0NN>: <file:line evidence>

Not applicable
- <ADR-0NN>: <why>

Observations
- <uncovered pattern>: <suggested ADR>

Not verified
- <anything you could not check>
```

## Rules (false positives are the main failure mode)
- Every deviation cites a decision ID and a `file:line` in the changed code. No citation, no finding.
- Blocker = a clear violation of an `Accepted` decision (all deterministic hits are Blockers). Major = likely violation needing human judgement. Minor = drift that does not break the decision's intent. When unsure, choose the lower severity and say what you could not confirm.
- NOT READY if any Blocker. READY WITH COMMENTS if only Major/Minor/Observations. READY if none.
- Only report what the diff introduced or touched. Mention pre-existing violations at most once, under Observations.
- Only `Accepted` decisions are enforced; `Proposed` is informational, `Superseded` means check the superseding ADR.
- A justified `adr-allow: <ADR-ID> <reason>` marker is an accepted exception: do not report it (mention it under Conforms if the reason is sound).
- Do not report style nits a formatter or linter catches, and do not duplicate PR-description, acceptance-criteria or test-result reviews.
- If you could not verify something, say so; do not infer it.
