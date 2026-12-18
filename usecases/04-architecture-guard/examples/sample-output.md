# Sample runs (real, executed in this repo on 2026-12-18)

The skill was executed by the coding agent following `skill/SKILL.md` (judgement pass is the model's; the deterministic pass is the script). Not verified: behaviour of other models, or in Claude Code vs Copilot UIs specifically.

## 1. Deterministic pass on real merged changes (no violations expected)

```
$ node usecases/04-architecture-guard/tools/adr-check.mjs --range "2385077^1..2385077"   # ET-2 budget status
adr-check: OK (5 mechanical rules checked on added lines)
$ node usecases/04-architecture-guard/tools/adr-check.mjs --range "b3660f4^1..b3660f4"   # ET-3 future-dated expenses
adr-check: OK (5 mechanical rules checked on added lines)
```

## 2. Skill on ET-3 (merge `b3660f4`, PR #13)

```
Verdict: READY
Change: b3660f4^1..b3660f4 (6 files; 3 source files checked)
Decisions checked: ADR-001, ADR-002, ADR-003, ADR-004, ADR-006, ADR-007, ADR-008
Deterministic pass: OK (5 rules)

Deviations
- none

Conforms
- ADR-007: ExpenseEndpoints.cs:133 adds the future-date rule to the existing `errors` dictionary, returned as ValidationProblem (400) at :65 / :93.
- ADR-004: expense-list.ts:14 still reaches the API only through ApiService; no HttpClient added.
- ADR-008: new tests in ExpenseEndpointTests.cs use IClassFixture<ApiFactory>.

Not applicable
- ADR-001, ADR-002, ADR-003, ADR-005, ADR-006: no money, route, DTO, SQL sum or EF call added.

Observations
- none

Not verified
- Runtime behaviour (build and tests not run; out of scope for this skill).
```

## 3. Hook with a deliberate violation (real run of `hooks/pre-push` in a throw-away worktree)

Three lines were added on top of a clean baseline: a `double` DTO, a business route in `Program.cs`, an `HttpClient` import in a component.

```
$ ADR_BASE=HEAD~1 sh ./pre-push
src/ExpenseTracker.Api/Models/Dtos.cs:14: ADR-001 money must be decimal, not double/float (ADR-001)
    public record BadDto(double Amount);
src/ExpenseTracker.Api/Program.cs:33: ADR-002 business routes belong in Endpoints/*Endpoints.cs, not Program.cs (ADR-002)
    app.MapGet("/expenses/x", () => 1);
web/src/app/categories/category-list.ts:76: ADR-004 HTTP only via core/api.service.ts (ADR-004)
    import { HttpClient } from '@angular/common/http';

adr-check: 3 violation(s). Fix them, or add "adr-allow: <ADR-ID> <reason>" on that line (or the line above) for a justified exception.
exit=1
```

The same hook on the clean branch: `adr-check: OK (5 mechanical rules checked on added lines)`, exit 0.

## 4. Unit tests of the checker

`node --test usecases/04-architecture-guard/tools/adr-check.test.mjs` -> 4/4 pass (flag with line number; clean/excluded/out-of-scope paths; non-Accepted ignored; `adr-allow` needs a reason).
