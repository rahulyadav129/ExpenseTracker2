# Architecture decision records

Short records of architecture decisions the code already follows. Each one is derived from `CLAUDE.md` / `.github/instructions/` and from what the code actually does; none is new policy. The `architecture-verification` skill compares a branch or PR against them.

| ID | Decision | Scope |
|---|---|---|
| [ADR-001](ADR-001-money-is-decimal.md) | Money is `decimal` | `src/`, `web/` models |
| [ADR-002](ADR-002-endpoints-in-extension-methods.md) | Endpoints live in `Endpoints/*Endpoints.cs` | `src/` |
| [ADR-003](ADR-003-dtos-never-entities.md) | DTO records, never EF entities, cross the API boundary | `src/` |
| [ADR-004](ADR-004-http-only-via-api-service.md) | HTTP only via `core/api.service.ts` | `web/` |
| [ADR-005](ADR-005-sqlite-decimal-sums-in-memory.md) | SQLite decimal sums happen in memory | `src/` |
| [ADR-006](ADR-006-async-ef-with-cancellation.md) | Async EF with `CancellationToken`; `AsNoTracking()` for reads | `src/` |
| [ADR-007](ADR-007-http-status-conventions.md) | 400 validation / 409 conflict / 404 missing | `src/` |
| [ADR-008](ADR-008-tests-use-apifactory.md) | Integration tests use `ApiFactory` (in-memory SQLite) | `tests/` |

Feature-level decisions recorded per ticket (for example ET-2 D1-D10 in `docs/examples/ET-2-traceability.md`) are also valid reference points: a change that contradicts one of them is a deviation.

To change a decision, add a new ADR that supersedes the old one (set `Status: Superseded by ADR-0NN`) and update `CLAUDE.md` and `.github/` instructions in the same PR.
