namespace ExpenseTracker.Api.Models;

public class Category
{
    public int Id { get; set; }

    public required string Name { get; set; }

    // Optional; reserved for a future budget-alert feature.
    public decimal? MonthlyBudget { get; set; }

    public List<Expense> Expenses { get; set; } = [];
}
