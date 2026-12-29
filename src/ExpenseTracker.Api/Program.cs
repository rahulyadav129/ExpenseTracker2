using ExpenseTracker.Api.Data;
using ExpenseTracker.Api.Endpoints;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Default")));

// Allow the Angular dev server to call the API during local development.
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(
            "http://localhost:4200",
            "http://127.0.0.1:4200"
        ).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// EnsureCreated is a scaffolding shortcut; replace it with EF Core migrations later.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
}

app.UseCors();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapCategoryEndpoints();
app.MapExpenseEndpoints();

app.Run();

public partial class Program;
