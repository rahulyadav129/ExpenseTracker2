---
name: architecture-verification
description: Checks a branch or PR's code against the project's recorded architecture decisions (docs/decisions ADRs, Copilot instruction files, ticket decisions such as ET-2 D1-D10) and reports each deviation with file:line evidence. Use when asked whether a change follows the architecture, to verify a PR against decision records, or before requesting review of structural changes.
---

# Architecture Verification

Compare the current branch's diff with the recorded architecture decisions and report every deviation. Read-only: never edit code, commit, push, merge, or comment on the PR or ticket unless asked.

## Inputs
- Diff: `git diff <base>...HEAD` (base defaults to `main`; use the user's base if given). For an already merged change, use the merge's range, e.g. `git diff <sha>^..<sha>`. Also read `git log <base>..HEAD --oneline`. Run these in the terminal.
- Decisions: every file in `docs/decisions/` (`ADR-*.md`; each has a "A change deviates if" section), `.github/copilot-instructions.md` plus the matching files in `.github/instructions/` (`dotnet` for `src/` and `tests/`, `angular` for `web/`), and any ticket decision tables referenced from the diff or branch (for example `docs/examples/ET-2-traceability.md`, D1-D10).
- If `docs/decisions/` is missing or empty, say so and fall back to the instruction files only, labelling them as such. Do not invent decisions.

## Steps
1. **Scope**: list changed files under `src/`, `tests/` and `web/src/`. Ignore generated files, migrations output, lock files and docs.
2. **Load decisions**: list the decision IDs you will check against, with their one-line statements.
3. **Check each changed hunk** against every decision whose scope matches the file. Read the surrounding code, not just the diff lines, so that an existing exemption (for example the `/health` route in `Program.cs`) is not reported.
4. **Record deviations**: for each, give the decision ID, the `file:line` in the changed code, a short quote or description of what the code does, and the concrete fix. Decide whether the decision is clear-cut (Blocker), or arguable (Major/Minor).
5. **Record conformance**: list decisions that the change touched and followed, so the reader sees they were checked. List decisions that did not apply.
6. **Proposed ADR**: if the change introduces a new structural pattern that no decision covers (new project layer, new library for HTTP/persistence, a new cross-cutting convention), report it as an Observation and suggest a short new ADR. Do not treat it as a deviation.
7. Optionally run `dotnet build` / `dotnet test` only if the user asks; this skill judges design, not behaviour.

## Output format
```
Verdict: READY | READY WITH COMMENTS | NOT READY
Change: <branch or range> (<n> files checked)
Decisions checked: <ADR-001, ADR-002, ...>

Deviations
- [Blocker|Major|Minor] <ADR-0NN or Dn> <file:line>: <what the code does> -> <fix>

Conforms
- <ADR-0NN>: <file:line evidence that it was followed>

Not applicable
- <ADR-0NN>: <why>

Observations
- <uncovered pattern>: <suggested ADR>

Not verified
- <anything you could not check>
```

## Rules
- NOT READY if any Blocker exists. READY WITH COMMENTS if only Major or Minor deviations or observations remain. READY if there are none.
- Blocker = a clear violation of an "Accepted" decision. Major = likely violation needing human judgement. Minor = drift that does not break the decision's intent.
- Every deviation cites a decision ID and a `file:line` in the changed code. No citation means no finding.
- Only report deviations introduced or touched by the diff; do not audit unchanged code. Mention pre-existing violations at most once, under Observations.
- A decision with `Status: Superseded` is not enforced; check the superseding ADR instead.
- Do not report style nits that a formatter or linter would catch, and do not duplicate `pr-readiness-review` concerns (acceptance criteria, PR description, test pass/fail).
- If you could not verify something, say so; do not infer it.
