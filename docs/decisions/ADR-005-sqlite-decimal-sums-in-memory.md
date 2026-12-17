# ADR-005: SQLite decimal sums happen in memory

Status: Accepted. Source: code comments in `CategoryEndpoints.cs`; ET-2 D9.

## Decision
SQLite cannot translate `SUM`/`Average` over `decimal` columns. Totals of money are computed by selecting the amounts (`.Select(e => e.Amount).ToListAsync(ct)`) and summing in memory with `decimal` arithmetic, with a short comment saying why. Queries filter by date/category in SQL first so only the needed rows are loaded.

## Why
Converting to `double` to make SQL `SUM` work would break ADR-001 and lose exactness.

## Example in the code
`CategoryEndpoints.cs` (both budget-status endpoints): "SQLite cannot SUM a decimal column in SQL, so the amounts are summed in memory".

## A change deviates if
It uses `SumAsync`/`AverageAsync` (or `.Sum` inside an EF query) over a `decimal` column, or casts to `double` to aggregate in SQL. Loading an unfiltered table to sum it is a Minor concern (unbounded list).
