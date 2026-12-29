# Writing decisions a machine and a reviewer can check

A decision that cannot be checked is a wish. Write each ADR so that someone who has not read it can look at a diff and say "deviates" or "conforms".

## 1. Pick the right checker for each decision

| Kind of decision | Example | Checker |
|---|---|---|
| Forbidden token/API in known places | no `double` for money; no `HttpClient` outside the API service; no `print(` in `src/` | `adr-check` block (deterministic, free, no false positives if scoped) |
| Required structure that a regex cannot see | "every endpoint has a test"; "DTOs, not entities, cross the boundary" | Skill reads the diff; write sharp "A change deviates if" bullets |
| Taste, naming, formatting | "prefer small functions" | Neither. Use your linter/formatter, or do not record it |

## 2. Keep false positives near zero (this decides adoption)
- Scope by path (`paths`) and exempt known legitimate places (`except`) in the rule itself.
- Rules see only lines **added** by the diff. Existing violations are never reported, so adopting the guard on a messy codebase does not block anyone.
- Prefer a narrow regex that misses some violations over a broad one that cries wolf; the skill and human review cover the rest.
- Allow justified exceptions in the code: `adr-allow: ADR-007 reason` (reason mandatory, visible in review).
- If a rule is wrong twice, fix or delete the rule; do not train people to ignore it.

## 3. Statement quality
- Imperative, one rule per ADR, names the scope.
- "A change deviates if" lists observable facts, not intent.
- Record known exemptions explicitly.
- Add the rule's example from real code, so the reader can pattern-match.

## 4. Lifecycle
- New ADR starts `Proposed`; set `Accepted` in the PR that the team agrees on it. Only `Accepted` is enforced.
- Changing a decision: new ADR, old one `Superseded by ADR-0NN`, same PR.
- Numbering: `ADR-NNN-short-slug.md`, the ID is read from the file name.

## 5. Test the rule before accepting it
`node tools/architecture-guard/adr-check.mjs --range <old-merge>^1..<old-merge>` on 3 recent merged changes: it should be silent on good ones. Then add one deliberate violation and confirm it fires.
