using ExpenseTracker.Api.Data;
using ExpenseTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Api.Endpoints;

public static class ExpenseEndpoints
{
    public static void MapExpenseEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/expenses");

        group.MapGet("/", async (
            int? categoryId, DateOnly? from, DateOnly? to,
            AppDbContext db, CancellationToken ct) =>
        {
            if (from is not null && to is not null && from > to)
            {
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["from"] = ["'from' must not be later than 'to'."],
                });
            }

            var query = db.Expenses.AsNoTracking().AsQueryable();

            if (categoryId is not null)
            {
                query = query.Where(e => e.CategoryId == categoryId);
            }

            if (from is not null)
            {
                query = query.Where(e => e.Date >= from);
            }

            if (to is not null)
            {
                query = query.Where(e => e.Date <= to);
            }

            var expenses = await query
                .OrderByDescending(e => e.Date)
                .ThenByDescending(e => e.Id)
                .Select(e => new ExpenseResponse(e.Id, e.Amount, e.Date, e.Note, e.CategoryId, e.Category.Name))
                .ToListAsync(ct);

            return Results.Ok(expenses);
        });

        group.MapGet("/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var expense = await db.Expenses
                .AsNoTracking()
                .Where(e => e.Id == id)
                .Select(e => new ExpenseResponse(e.Id, e.Amount, e.Date, e.Note, e.CategoryId, e.Category.Name))
                .FirstOrDefaultAsync(ct);

            return expense is null ? Results.NotFound() : Results.Ok(expense);
        });

        group.MapPost("/", async (ExpenseRequest request, AppDbContext db, CancellationToken ct) =>
        {
            var errors = await ValidateAsync(request, db, ct);
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            var expense = new Expense
            {
                Amount = request.Amount,
                Date = request.Date,
                Note = request.Note,
                CategoryId = request.CategoryId,
            };
            db.Expenses.Add(expense);
            await db.SaveChangesAsync(ct);

            var response = await ToResponseAsync(expense.Id, db, ct);
            return Results.Created($"/api/expenses/{expense.Id}", response);
        });

        group.MapPut("/{id:int}", async (int id, ExpenseRequest request, AppDbContext db, CancellationToken ct) =>
        {
            var expense = await db.Expenses.FindAsync([id], ct);
            if (expense is null)
            {
                return Results.NotFound();
            }

            var errors = await ValidateAsync(request, db, ct);
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            expense.Amount = request.Amount;
            expense.Date = request.Date;
            expense.Note = request.Note;
            expense.CategoryId = request.CategoryId;
            await db.SaveChangesAsync(ct);

            return Results.Ok(await ToResponseAsync(id, db, ct));
        });

        group.MapDelete("/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var expense = await db.Expenses.FindAsync([id], ct);
            if (expense is null)
            {
                return Results.NotFound();
            }

            db.Expenses.Remove(expense);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
    }

    private static async Task<Dictionary<string, string[]>> ValidateAsync(
        ExpenseRequest request, AppDbContext db, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();

        if (request.Amount <= 0)
        {
            errors["amount"] = ["Amount must be greater than zero."];
        }

        if (request.Date > DateOnly.FromDateTime(DateTime.UtcNow))
        {
            errors["date"] = ["Date must not be in the future."];
        }

        if (request.Note is { Length: > 200 })
        {
            errors["note"] = ["Note must be at most 200 characters."];
        }

        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, ct))
        {
            errors["categoryId"] = ["Category does not exist."];
        }

        return errors;
    }

    private static Task<ExpenseResponse> ToResponseAsync(int id, AppDbContext db, CancellationToken ct) =>
        db.Expenses
            .AsNoTracking()
            .Where(e => e.Id == id)
            .Select(e => new ExpenseResponse(e.Id, e.Amount, e.Date, e.Note, e.CategoryId, e.Category.Name))
            .FirstAsync(ct);
}
