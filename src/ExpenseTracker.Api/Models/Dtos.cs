namespace ExpenseTracker.Api.Models;

public record ExpenseRequest(decimal Amount, DateOnly Date, string? Note, int CategoryId);

public record ExpenseResponse(int Id, decimal Amount, DateOnly Date, string? Note, int CategoryId, string CategoryName);

public record CategoryRequest(string? Name, decimal? MonthlyBudget);

public record CategoryResponse(int Id, string Name, decimal? MonthlyBudget);

public record BudgetStatusResponse(decimal? Budget, decimal Spent, decimal? Remaining, bool IsOverBudget);

public record CategoryBudgetStatusResponse(int CategoryId, decimal? Budget, decimal Spent, decimal? Remaining, bool IsOverBudget);
