# ADR-007: Validation is 400, duplicate or in-use is 409, missing is 404

Status: Accepted. Source: `CLAUDE.md` (.NET standards); ET-2 D3-D5.

## Decision
- Invalid input returns `Results.ValidationProblem(...)` (400), keyed by the offending field name.
- A duplicate or still-referenced resource returns `Results.Conflict(...)` (409).
- A missing resource returns `Results.NotFound()` (404).

## Example in the code
`CategoryEndpoints.cs`: malformed `month` -> 400; duplicate category name -> 409; deleting a category that has expenses -> 409; unknown id -> 404.

## A change deviates if
It returns another status for these cases (for example `BadRequest` with a bare string, 422, 500, or 200 with an error body), or throws instead of returning a result.
