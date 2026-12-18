# ADR-001: Money is `decimal`

Status: Accepted. Source: `CLAUDE.md` (.NET standards); ET-2 D9.

## Decision
Every monetary value is `decimal` (or `decimal?`) in entities, DTOs and calculations. Never `double` or `float`. Frontend money fields are plain `number` in `web/src/app/core/models.ts` because JSON has no decimal type; no arithmetic on money beyond display is done there.

## Why
Binary floating point cannot represent 0.10 + 0.20 exactly. Budget comparisons (`spent > budget`) must be exact.

## Example in the code
`Dtos.cs`: `ExpenseRequest(decimal Amount, ...)`, `BudgetStatusResponse(decimal? Budget, decimal Spent, ...)`.

## A change deviates if
It adds a money property or calculation typed `double`/`float`, or casts money through them.

## Mechanical check
Enforced by `adr-check` (use case 04) on added lines; judgement calls stay with the skill.

```adr-check
forbid: \b(double|float)\b
paths: src/**/Models/*.cs, src/**/Endpoints/*.cs
message: money must be decimal, not double/float (ADR-001)
```
