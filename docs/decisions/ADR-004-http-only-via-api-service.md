# ADR-004: HTTP only via `core/api.service.ts`

Status: Accepted. Source: `CLAUDE.md` (Angular standards).

## Decision
All HTTP calls go through `ApiService` in `web/src/app/core/api.service.ts`. Components never inject or call `HttpClient`. Shared types live in `core/models.ts`.

## Why
One place owns the base URL, parameters and error shapes; components stay testable with a mocked `ApiService`.

## Example in the code
`category-list.ts` and `expense-list.ts` inject `ApiService`; only `api.service.ts` imports `HttpClient`.

## A change deviates if
A file under `web/src/` other than `api.service.ts` (and its spec / test setup such as `provideHttpClient`) imports or injects `HttpClient`, or hardcodes an API URL.

## Mechanical check
Enforced by `adr-check` (use case 04) on added lines; judgement calls stay with the skill.

```adr-check
forbid: \bHttpClient\b|https?://localhost
paths: web/src/**/*.ts
except: web/src/**/api.service.ts, web/src/**/*.spec.ts
message: HTTP only via core/api.service.ts (ADR-004)
```
