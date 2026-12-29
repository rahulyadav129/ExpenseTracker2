# ADR-006: Async EF with `CancellationToken`; `AsNoTracking()` for reads

Status: Accepted. Source: `CLAUDE.md` (.NET standards).

## Decision
Every endpoint that touches the database takes a `CancellationToken ct`, uses async EF methods (`ToListAsync(ct)`, `AnyAsync(ct)`, `SaveChangesAsync(ct)`), and passes the token on. Read-only queries use `AsNoTracking()`.

## Why
Cancelled requests stop doing work; untracked reads are cheaper and cannot be saved by accident.

## Example in the code
`db.Categories.AsNoTracking().OrderBy(c => c.Name).Select(...).ToListAsync(ct)`.

## A change deviates if
A DB-touching endpoint lacks the `CancellationToken`, calls a sync EF method (`ToList`, `Any`, `SaveChanges`, `.Result`, `.Wait()`), omits the token from an async call, or runs a read-only query without `AsNoTracking()`.
