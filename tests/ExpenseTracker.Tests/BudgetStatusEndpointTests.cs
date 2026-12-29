using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using ExpenseTracker.Api.Models;

namespace ExpenseTracker.Tests;

// Tests for Jira ET-2 (budget status). Decisions D1-D10 are recorded in docs/examples/ET-2-traceability.md.
public class BudgetStatusEndpointTests : IClassFixture<ApiFactory>
{
    private const string March = "2026-03";

    private readonly HttpClient _client;

    public BudgetStatusEndpointTests(ApiFactory factory) => _client = factory.CreateClient();

    // The tests deserialize into their own record so they do not depend on the production DTO's shape.
    private sealed record BudgetStatusBody(decimal? Budget, decimal Spent, decimal? Remaining, bool IsOverBudget);

    // Each test creates its own category, so tests sharing the fixture's database cannot affect each other.
    private async Task<int> CreateCategoryAsync(decimal? monthlyBudget)
    {
        var name = $"cat-{Guid.NewGuid():N}";
        var response = await _client.PostAsJsonAsync("/api/categories", new CategoryRequest(name, monthlyBudget));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<CategoryResponse>())!.Id;
    }

    private async Task AddExpenseAsync(int categoryId, decimal amount, string date)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/expenses", new ExpenseRequest(amount, DateOnly.Parse(date), null, categoryId));
        response.EnsureSuccessStatusCode();
    }

    private async Task<BudgetStatusBody> GetStatusAsync(int categoryId, string month = March)
    {
        var response = await _client.GetAsync($"/api/categories/{categoryId}/budget-status?month={month}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<BudgetStatusBody>())!;
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    [Trait("AC", "ET-2-5")]
    public async Task BudgetStatus_UnderBudget_ReturnsBudgetSpentAndRemaining()
    {
        var id = await CreateCategoryAsync(100m);
        await AddExpenseAsync(id, 40m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(new BudgetStatusBody(100m, 40m, 60m, false), status);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    [Trait("AC", "ET-2-5")]
    public async Task BudgetStatus_ExactlyAtBudget_IsNotOverBudget()
    {
        var id = await CreateCategoryAsync(100m);
        await AddExpenseAsync(id, 100m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(new BudgetStatusBody(100m, 100m, 0m, false), status);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    [Trait("AC", "ET-2-5")]
    public async Task BudgetStatus_OverBudget_ReturnsNegativeRemaining()
    {
        var id = await CreateCategoryAsync(100m);
        await AddExpenseAsync(id, 130m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(new BudgetStatusBody(100m, 130m, -30m, true), status);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    public async Task BudgetStatus_CountsOnlyRequestedCalendarMonthIncludingFirstAndLastDay()
    {
        var id = await CreateCategoryAsync(1000m);
        await AddExpenseAsync(id, 50m, "2026-02-28");
        await AddExpenseAsync(id, 10m, "2026-03-01");
        await AddExpenseAsync(id, 20m, "2026-03-31");
        await AddExpenseAsync(id, 70m, "2026-04-01");

        var status = await GetStatusAsync(id);

        Assert.Equal(30m, status.Spent);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    public async Task BudgetStatus_IgnoresExpensesOfOtherCategories()
    {
        var id = await CreateCategoryAsync(100m);
        var other = await CreateCategoryAsync(100m);
        await AddExpenseAsync(id, 15m, "2026-03-10");
        await AddExpenseAsync(other, 99m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(15m, status.Spent);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    public async Task BudgetStatus_ZeroBudgetWithSpending_IsOverBudget()
    {
        var id = await CreateCategoryAsync(0m);
        await AddExpenseAsync(id, 5m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(new BudgetStatusBody(0m, 5m, -5m, true), status);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    public async Task BudgetStatus_WithoutMonth_ReturnsBadRequest()
    {
        var id = await CreateCategoryAsync(100m);

        var response = await _client.GetAsync($"/api/categories/{id}/budget-status");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [Trait("AC", "ET-2-1")]
    [InlineData("2026-13")]
    [InlineData("2026-1")]
    [InlineData("abc")]
    [InlineData("2026-03-01")]
    public async Task BudgetStatus_WithMalformedMonth_ReturnsBadRequest(string month)
    {
        var id = await CreateCategoryAsync(100m);

        var response = await _client.GetAsync($"/api/categories/{id}/budget-status?month={month}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    [Trait("AC", "ET-2-1")]
    public async Task BudgetStatus_UnknownCategory_ReturnsNotFound()
    {
        // Proves the route exists (200 for a real category) so the 404 below cannot be a missing-route 404.
        var id = await CreateCategoryAsync(100m);
        var known = await _client.GetAsync($"/api/categories/{id}/budget-status?month={March}");
        Assert.Equal(HttpStatusCode.OK, known.StatusCode);

        var unknown = await _client.GetAsync($"/api/categories/{id + 100_000}/budget-status?month={March}");

        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
    }

    [Fact]
    [Trait("AC", "ET-2-2")]
    public async Task BudgetStatus_WithoutMonthlyBudget_ReturnsNullBudgetAndIsNotOverBudget()
    {
        var id = await CreateCategoryAsync(null);
        await AddExpenseAsync(id, 25m, "2026-03-10");

        var status = await GetStatusAsync(id);

        Assert.Equal(new BudgetStatusBody(null, 25m, null, false), status);
    }

    [Fact]
    [Trait("AC", "ET-2-3")]
    public void BudgetStatusResponse_MoneyPropertiesAreDecimal()
    {
        var type = typeof(Program).Assembly.GetType("ExpenseTracker.Api.Models.BudgetStatusResponse");
        Assert.NotNull(type);

        Assert.Equal(typeof(decimal?), Property(type, "Budget"));
        Assert.Equal(typeof(decimal), Property(type, "Spent"));
        Assert.Equal(typeof(decimal?), Property(type, "Remaining"));

        static Type Property(Type owner, string name) =>
            owner.GetProperty(name, BindingFlags.Public | BindingFlags.Instance)?.PropertyType
            ?? throw new Xunit.Sdk.XunitException($"{owner.Name}.{name} is missing.");
    }

    [Fact]
    [Trait("AC", "ET-2-3")]
    public async Task BudgetStatus_SumsMoneyWithoutBinaryRoundingError()
    {
        var id = await CreateCategoryAsync(1m);
        await AddExpenseAsync(id, 0.10m, "2026-03-10");
        await AddExpenseAsync(id, 0.20m, "2026-03-11");

        var status = await GetStatusAsync(id);

        Assert.Equal(0.30m, status.Spent);
        Assert.Equal(0.70m, status.Remaining);
    }

    [Theory]
    [InlineData("0001-01")]
    [InlineData("9999-12")]
    public async Task BudgetStatus_AtTheEdgesOfTheDateRange_DoesNotFail(string month)
    {
        var id = await CreateCategoryAsync(10m);

        var status = await GetStatusAsync(id, month);

        Assert.Equal(new BudgetStatusBody(10m, 0m, 10m, false), status);
    }

    private sealed record CategoryStatusBody(int CategoryId, decimal? Budget, decimal Spent, decimal? Remaining, bool IsOverBudget);

    [Fact]
    public async Task AllBudgetStatuses_ReturnsOneEntryPerBudgetedCategoryForTheMonth()
    {
        var over = await CreateCategoryAsync(10m);
        var under = await CreateCategoryAsync(100m);
        var noBudget = await CreateCategoryAsync(null);
        await AddExpenseAsync(over, 15m, "2026-04-01");
        await AddExpenseAsync(over, 99m, "2026-05-01");
        await AddExpenseAsync(under, 20m, "2026-04-30");
        await AddExpenseAsync(noBudget, 5m, "2026-04-10");

        var response = await _client.GetAsync("/api/categories/budget-status?month=2026-04");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var all = (await response.Content.ReadFromJsonAsync<List<CategoryStatusBody>>())!;

        Assert.Equal(new CategoryStatusBody(over, 10m, 15m, -5m, true), all.Single(s => s.CategoryId == over));
        Assert.Equal(new CategoryStatusBody(under, 100m, 20m, 80m, false), all.Single(s => s.CategoryId == under));
        Assert.DoesNotContain(all, s => s.CategoryId == noBudget);
    }

    [Theory]
    [InlineData("")]
    [InlineData("?month=2026-13")]
    [InlineData("?month=abc")]
    public async Task AllBudgetStatuses_WithMissingOrMalformedMonth_ReturnsBadRequest(string query)
    {
        var response = await _client.GetAsync($"/api/categories/budget-status{query}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
