using System.Net;
using System.Net.Http.Json;
using ExpenseTracker.Api.Models;

namespace ExpenseTracker.Tests;

public class CategoryEndpointTests : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client;

    public CategoryEndpointTests(ApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task List_ReturnsSeededCategories()
    {
        var list = await _client.GetFromJsonAsync<List<CategoryResponse>>("/api/categories");

        Assert.NotNull(list);
        Assert.Contains(list, c => c.Name == "Food");
    }

    [Fact]
    public async Task Create_WithDuplicateName_ReturnsConflict()
    {
        var response = await _client.PostAsJsonAsync("/api/categories", new CategoryRequest("Food", null));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Create_WithBlankName_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/categories", new CategoryRequest("  ", null));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Delete_CategoryWithExpenses_ReturnsConflict()
    {
        await _client.PostAsJsonAsync("/api/expenses", new ExpenseRequest(5m, new DateOnly(2026, 12, 1), null, 3));

        var response = await _client.DeleteAsync("/api/categories/3");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }
}
