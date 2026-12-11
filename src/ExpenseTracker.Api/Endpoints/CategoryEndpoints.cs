using ExpenseTracker.Api.Data;
using ExpenseTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Api.Endpoints;

public static class CategoryEndpoints
{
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
