using System.Globalization;
using ExpenseTracker.Api.Data;
using ExpenseTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Api.Endpoints;

public static class CategoryEndpoints
{
    // Accepts exactly yyyy-MM (four-digit year, two-digit month) and returns the first day of that month.
    private static bool TryParseMonth(string? month, out DateOnly firstDay)
    {
        firstDay = default;
        return month is { Length: 7 }
            && DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out firstDay);
    }

    private static IResult InvalidMonth() =>
        Results.ValidationProblem(
            new Dictionary<string, string[]> { ["month"] = ["Month is required and must look like yyyy-MM, e.g. 2026-03."] });

    // The last day is computed directly because AddMonths(1) would overflow for 9999-12.
    private static DateOnly LastDayOf(DateOnly firstDay) =>
        new(firstDay.Year, firstDay.Month, DateTime.DaysInMonth(firstDay.Year, firstDay.Month));

    private static (decimal? Budget, decimal Spent, decimal? Remaining, bool IsOverBudget) Evaluate(decimal? budget, decimal spent) =>
        (budget, spent, budget - spent, budget is not null && spent > budget);

    public static void MapCategoryEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/categories");

        group.MapGet("/budget-status", async (string? month, AppDbContext db, CancellationToken ct) =>
        {
            if (!TryParseMonth(month, out var firstDay))
            {
                return InvalidMonth();
            }

            var lastDay = LastDayOf(firstDay);
            var budgeted = await db.Categories
                .AsNoTracking()
                .Where(c => c.MonthlyBudget != null)
                .OrderBy(c => c.Name)
                .Select(c => new { c.Id, c.MonthlyBudget })
                .ToListAsync(ct);

            // SQLite cannot SUM a decimal column in SQL, so the amounts are summed in memory (exact decimal math).
            var expenses = await db.Expenses
                .AsNoTracking()
                .Where(e => e.Date >= firstDay && e.Date <= lastDay && e.Category.MonthlyBudget != null)
                .Select(e => new { e.CategoryId, e.Amount })
                .ToListAsync(ct);
            var spentByCategory = expenses
                .GroupBy(e => e.CategoryId)
                .ToDictionary(g => g.Key, g => g.Sum(e => e.Amount));

            return Results.Ok(budgeted.Select(c =>
            {
                var s = Evaluate(c.MonthlyBudget, spentByCategory.GetValueOrDefault(c.Id));
                return new CategoryBudgetStatusResponse(c.Id, s.Budget, s.Spent, s.Remaining, s.IsOverBudget);
            }).ToList());
        });

        group.MapGet("/", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Categories
                .AsNoTracking()
                .OrderBy(c => c.Name)
                .Select(c => new CategoryResponse(c.Id, c.Name, c.MonthlyBudget))
                .ToListAsync(ct)));

        group.MapPost("/", async (CategoryRequest request, AppDbContext db, CancellationToken ct) =>
        {
            var name = request.Name?.Trim();
            if (string.IsNullOrEmpty(name) || name.Length > 50)
            {
                return Results.ValidationProblem(
                    new Dictionary<string, string[]> { ["name"] = ["Name is required and must be at most 50 characters."] });
            }

            if (request.MonthlyBudget is < 0)
            {
                return Results.ValidationProblem(
                    new Dictionary<string, string[]> { ["monthlyBudget"] = ["Monthly budget cannot be negative."] });
            }

            if (await db.Categories.AnyAsync(c => c.Name == name, ct))
            {
                return Results.Conflict(new { error = $"Category '{name}' already exists." });
            }

            var category = new Category { Name = name, MonthlyBudget = request.MonthlyBudget };
            db.Categories.Add(category);
            await db.SaveChangesAsync(ct);

            return Results.Created(
                $"/api/categories/{category.Id}",
                new CategoryResponse(category.Id, category.Name, category.MonthlyBudget));
        });

        group.MapGet("/{id:int}/budget-status", async (int id, string? month, AppDbContext db, CancellationToken ct) =>
        {
            if (!TryParseMonth(month, out var firstDay))
            {
                return InvalidMonth();
            }

            var category = await db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
            if (category is null)
            {
                return Results.NotFound();
            }

            var lastDay = LastDayOf(firstDay);

            // SQLite cannot SUM a decimal column in SQL, so the amounts are summed in memory (exact decimal math).
            var amounts = await db.Expenses
                .AsNoTracking()
                .Where(e => e.CategoryId == id &&                 e.Date >= firstDay && e.Date <= lastDay)
                .Select(e => e.Amount)
                .ToListAsync(ct);

                            var s = Evaluate(category.MonthlyBudget, amounts.Sum());
                            return Results.Ok(new BudgetStatusResponse(s.Budget, s.Spent, s.Remaining, s.IsOverBudget));
        });

        group.MapDelete("/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var category = await db.Categories.FindAsync([id], ct);
            if (category is null)
            {
                return Results.NotFound();
            }

            if (await db.Expenses.AnyAsync(e => e.CategoryId == id, ct))
            {
                return Results.Conflict(new { error = "Category still has expenses and cannot be deleted." });
            }

            db.Categories.Remove(category);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
    }
}
