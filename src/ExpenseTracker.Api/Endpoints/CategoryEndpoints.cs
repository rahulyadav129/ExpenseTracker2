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

    public static void MapCategoryEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/categories");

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
                return Results.ValidationProblem(
                    new Dictionary<string, string[]> { ["month"] = ["Month is required and must look like yyyy-MM, e.g. 2026-03."] });
            }

            var category = await db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
            if (category is null)
            {
                return Results.NotFound();
            }

            var nextMonth = firstDay.AddMonths(1);

            // SQLite cannot SUM a decimal column in SQL, so the amounts are summed in memory (exact decimal math).
            var amounts = await db.Expenses
                .AsNoTracking()
                .Where(e => e.CategoryId == id && e.Date >= firstDay && e.Date < nextMonth)
                .Select(e => e.Amount)
                .ToListAsync(ct);
            var spent = amounts.Sum();

            var budget = category.MonthlyBudget;
            return Results.Ok(new BudgetStatusResponse(
                budget,
                spent,
                budget - spent,
                IsOverBudget: budget is not null && spent > budget));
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
