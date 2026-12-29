using System.Net;
using System.Net.Http.Json;
using ExpenseTracker.Api.Models;

namespace ExpenseTracker.Tests;

public class ExpenseEndpointTests : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client;

    public ExpenseEndpointTests(ApiFactory factory) => _client = factory.CreateClient();

    private static ExpenseRequest ValidRequest(decimal amount = 12.50m, int categoryId = 1) =>
        new(amount, new DateOnly(2026, 12, 1), "Lunch", categoryId);

    [Fact]
    public async Task Create_WithValidRequest_ReturnsCreatedWithCategoryName()
    {
        var response = await _client.PostAsJsonAsync("/api/expenses", ValidRequest());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ExpenseResponse>();
        Assert.NotNull(body);
        Assert.Equal("Food", body.CategoryName);
        Assert.Equal(12.50m, body.Amount);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task Create_WithNonPositiveAmount_ReturnsBadRequest(decimal amount)
    {
        var response = await _client.PostAsJsonAsync("/api/expenses", ValidRequest(amount));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Create_WithUnknownCategory_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/expenses", ValidRequest(categoryId: 999));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task GetById_WhenMissing_ReturnsNotFound()
    {
        var response = await _client.GetAsync("/api/expenses/424242");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Update_ChangesAmount()
    {
        var created = await (await _client.PostAsJsonAsync("/api/expenses", ValidRequest()))
            .Content.ReadFromJsonAsync<ExpenseResponse>();

        var response = await _client.PutAsJsonAsync($"/api/expenses/{created!.Id}", ValidRequest(99m));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await response.Content.ReadFromJsonAsync<ExpenseResponse>();
        Assert.Equal(99m, updated!.Amount);
    }

    [Fact]
    public async Task Delete_RemovesExpense()
    {
        var created = await (await _client.PostAsJsonAsync("/api/expenses", ValidRequest()))
            .Content.ReadFromJsonAsync<ExpenseResponse>();

        var delete = await _client.DeleteAsync($"/api/expenses/{created!.Id}");
        var get = await _client.GetAsync($"/api/expenses/{created.Id}");

        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);
    }

    [Fact]
    public async Task List_FiltersByCategory()
    {
        await _client.PostAsJsonAsync("/api/expenses", ValidRequest(categoryId: 2));

        var list = await _client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses?categoryId=2");

        Assert.NotNull(list);
        Assert.NotEmpty(list);
        Assert.All(list, e => Assert.Equal(2, e.CategoryId));
    }

    [Fact]
    public async Task List_FiltersByFromDate()
    {
        await _client.PostAsJsonAsync("/api/expenses", new ExpenseRequest(1m, new DateOnly(2025, 1, 10), "old", 1));
        await _client.PostAsJsonAsync("/api/expenses", new ExpenseRequest(2m, new DateOnly(2025, 3, 10), "new", 1));

        var list = await _client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses?from=2025-03-01");

        Assert.NotNull(list);
        Assert.NotEmpty(list);
        Assert.All(list, e => Assert.True(e.Date >= new DateOnly(2025, 3, 1)));
        Assert.DoesNotContain(list, e => e.Note == "old");
    }

    [Fact]
    public async Task List_FiltersByToDate()
    {
        await _client.PostAsJsonAsync("/api/expenses", new ExpenseRequest(1m, new DateOnly(2024, 1, 10), "old", 1));
        await _client.PostAsJsonAsync("/api/expenses", new ExpenseRequest(1m, new DateOnly(2025, 6, 1), "after-to", 1));

        var list = await _client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses?to=2024-12-31");

        Assert.NotNull(list);
        Assert.NotEmpty(list);
        Assert.All(list, e => Assert.True(e.Date <= new DateOnly(2024, 12, 31)));
        Assert.DoesNotContain(list, e => e.Note == "after-to");
    }

    [Fact]
    public async Task List_FiltersByFromAndTo_IsInclusive()
    {
        foreach (var day in new[] { 9, 10, 20, 21 })
        {
            await _client.PostAsJsonAsync("/api/expenses",
                new ExpenseRequest(1m, new DateOnly(2023, 6, day), $"range-{day}", 1));
        }

        var list = await _client.GetFromJsonAsync<List<ExpenseResponse>>("/api/expenses?from=2023-06-10&to=2023-06-20");

        Assert.NotNull(list);
        Assert.Equal(["range-10", "range-20"], list.Select(e => e.Note).Order().ToArray());
    }

    private static DateOnly UtcToday => DateOnly.FromDateTime(DateTime.UtcNow);

    private static ExpenseRequest RequestOn(DateOnly date) => new(5m, date, "dated", 1);

    [Theory]
    [Trait("AC", "ET-3-2")]
    [Trait("AC", "ET-3-4")]
    [InlineData(-1)]
    [InlineData(0)]
    public async Task Create_DatedTodayOrEarlier_IsAccepted(int dayOffset)
    {
        var response = await _client.PostAsJsonAsync("/api/expenses", RequestOn(UtcToday.AddDays(dayOffset)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    [Trait("AC", "ET-3-1")]
    [Trait("AC", "ET-3-4")]
    public async Task Create_DatedTomorrow_ReturnsValidationProblemOnDate()
    {
        var response = await _client.PostAsJsonAsync("/api/expenses", RequestOn(UtcToday.AddDays(1)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<Microsoft.AspNetCore.Http.HttpValidationProblemDetails>();
        Assert.NotNull(problem);
        Assert.Contains("date", problem.Errors.Keys);
    }

    [Theory]
    [Trait("AC", "ET-3-2")]
    [Trait("AC", "ET-3-4")]
    [InlineData(-1)]
    [InlineData(0)]
    public async Task Update_DatedTodayOrEarlier_IsAccepted(int dayOffset)
    {
        var created = await (await _client.PostAsJsonAsync("/api/expenses", ValidRequest()))
            .Content.ReadFromJsonAsync<ExpenseResponse>();

        var response = await _client.PutAsJsonAsync($"/api/expenses/{created!.Id}", RequestOn(UtcToday.AddDays(dayOffset)));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    [Trait("AC", "ET-3-1")]
    [Trait("AC", "ET-3-4")]
    public async Task Update_DatedTomorrow_ReturnsBadRequestAndKeepsOriginalDate()
    {
        var created = await (await _client.PostAsJsonAsync("/api/expenses", ValidRequest()))
            .Content.ReadFromJsonAsync<ExpenseResponse>();

        var response = await _client.PutAsJsonAsync($"/api/expenses/{created!.Id}", RequestOn(UtcToday.AddDays(1)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var stored = await _client.GetFromJsonAsync<ExpenseResponse>($"/api/expenses/{created.Id}");
        Assert.Equal(created.Date, stored!.Date);
    }

    [Fact]
    public async Task List_FromLaterThanTo_ReturnsValidationProblem()
    {
        var response = await _client.GetAsync("/api/expenses?from=2025-03-01&to=2025-01-01");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("from", body);
    }
}
