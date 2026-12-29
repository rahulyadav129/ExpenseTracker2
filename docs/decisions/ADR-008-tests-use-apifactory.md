# ADR-008: Integration tests use `ApiFactory` (in-memory SQLite)

Status: Accepted. Source: `CLAUDE.md` (.NET standards); `tests/ExpenseTracker.Tests/ApiFactory.cs`.

## Decision
Endpoint tests in `tests/` host the API through `ApiFactory`, which swaps the database for a private in-memory SQLite connection. Tests never touch the real `expenses.db` file, and never hardcode a connection string.

## Why
Tests stay isolated and repeatable, and cannot damage developer data.

## A change deviates if
A test builds its own `WebApplicationFactory`/`DbContext` against a file database, references `expenses.db`, or a new endpoint ships with no `ApiFactory`-based test.

## Mechanical check
Enforced by `adr-check` (use case 04) on added lines; judgement calls stay with the skill.

```adr-check
forbid: expenses\.db|new\s+WebApplicationFactory<
paths: tests/**/*.cs
except: tests/**/ApiFactory.cs
message: integration tests must use ApiFactory (in-memory SQLite) (ADR-008)
```
