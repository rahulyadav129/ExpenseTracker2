# ADR-002: Endpoints live in `Endpoints/*Endpoints.cs`

Status: Accepted. Source: `CLAUDE.md` (.NET standards).

## Decision
Each resource's routes are registered by an extension method (`MapCategoryEndpoints`, `MapExpenseEndpoints`) in `src/ExpenseTracker.Api/Endpoints/<Resource>Endpoints.cs`. `Program.cs` only configures services and calls these methods.

## Why
Keeps `Program.cs` small and each resource's routes in one findable file.

## Example in the code
`Program.cs`: `app.MapCategoryEndpoints(); app.MapExpenseEndpoints();`. The only inline route there is the `/health` probe.

## A change deviates if
It adds business routes (`MapGet/MapPost/...`) to `Program.cs`, or puts a resource's routes outside an `Endpoints/*Endpoints.cs` extension method.
