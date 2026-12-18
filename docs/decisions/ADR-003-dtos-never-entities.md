# ADR-003: DTO records, never EF entities, cross the API boundary

Status: Accepted. Source: `CLAUDE.md` (.NET standards).

## Decision
Request and response types are records in `src/ExpenseTracker.Api/Models/Dtos.cs`. Endpoints never accept or return EF entities (`Expense`, `Category`) directly; they project with `.Select(... => new XResponse(...))`.

## Why
Entities carry navigation properties and storage concerns; exposing them leaks the schema and risks serialization cycles and over-posting.

## Example in the code
`CategoryEndpoints.cs`: `.Select(c => new CategoryResponse(c.Id, c.Name, c.MonthlyBudget))`.

## A change deviates if
An endpoint parameter or return value (including inside `Results.Ok/Created`) is an entity type, or a new request/response type is defined outside `Dtos.cs`. Anonymous objects for error bodies (`new { error = ... }`) are existing practice and not a deviation.
