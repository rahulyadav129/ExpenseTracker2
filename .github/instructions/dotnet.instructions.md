---
applyTo: "src/**/*.cs,tests/**/*.cs"
---

# .NET standards

- Money is `decimal`, never `double` or `float`.
- Endpoints live in `Endpoints/*Endpoints.cs` as extension methods; `Program.cs` only wires them up.
- Request and response types are DTO records in `Models/Dtos.cs`. Never return EF entities from an endpoint.
- Every endpoint that touches the DB takes a `CancellationToken` and uses async EF methods.
- Read-only queries use `AsNoTracking()`.
- Validate input and return `Results.ValidationProblem` (400). Duplicate or in-use resources return 409; missing resources return 404.
- Every new endpoint needs integration tests in `tests/` for the happy path and the main failure paths. Tests use `ApiFactory` (in-memory SQLite) and never the real DB file.
