namespace ExpenseTracker.Api.Models;

public class Expense
{
    public int Id { get; set; }

    // decimal, never double: double is binary floating point and cannot represent
    // values like 0.10 exactly, so money math would accumulate rounding errors.
    public decimal Amount { get; set; }

    public DateOnly Date { get; set; }

    public string? Note { get; set; }

    public int CategoryId { get; set; }

    public Category Category { get; set; } = null!;
}
