using FoodOrder.API.Data;
using FoodOrder.API.Data.Migrations;
using FoodOrder.API.Messaging;
using FoodOrder.API.Middleware;
using FoodOrder.API.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Net;
using System.Security.Claims;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// 1. Đăng ký Database riêng của POS Service (có CommandTimeout + Retry lỗi mạng thoáng qua; an toàn vì POS không mở BeginTransaction thủ công)
builder.Services.AddDbContext<PosDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("PosDbConnection"),
        sqlOptions =>
        {
            sqlOptions.CommandTimeout(30);
            sqlOptions.EnableRetryOnFailure(
                maxRetryCount: 3,
                maxRetryDelay: TimeSpan.FromSeconds(5),
                errorNumbersToAdd: null);
        }));

// 2. Đăng ký RabbitMQ Producer dưới dạng Singleton (quản lý chung 1 TCP Connection)
builder.Services.AddSingleton<IRabbitMqProducer, RabbitMqProducer>();
builder.Services.AddHttpClient<IHotelChargeFallbackClient, HotelChargeFallbackClient>();
builder.Services.AddScoped<IPosMenuService, PosMenuService>();
builder.Services.AddScoped<IPosOrderService, PosOrderService>();
builder.Services.AddHostedService<PosFailedSyncRetryWorker>();
const string DevJwtSecretFallback = "K9#mP2$vX7@nL4!qR8&zT5wB3!cH6@dF";

// 3. Cấu hình xác thực JWT phi trạng thái (dùng chung SecretKey với Hotel.API)
string secretKey = builder.Configuration["JwtSettings:SecretKey"]
    ?? throw new InvalidOperationException("Thiếu cấu hình JwtSettings:SecretKey.");
if (!builder.Environment.IsDevelopment() &&
    (string.IsNullOrWhiteSpace(secretKey) ||
     secretKey.Length < 32 ||
     string.Equals(secretKey, DevJwtSecretFallback, StringComparison.Ordinal)))
{
    throw new InvalidOperationException(
        "Production startup blocked: JwtSettings:SecretKey must be overridden via environment variable with at least 32 characters.");
}

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["JwtSettings:Issuer"],
            ValidAudience = builder.Configuration["JwtSettings:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role,
            ClockSkew = TimeSpan.Zero
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "ASA_PMS FoodOrder (POS) API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Dán chuỗi AccessToken lấy từ Hotel API (/api/auth/login)."
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

var forwardedHeadersOptions = new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
    ForwardLimit = 2
};
forwardedHeadersOptions.KnownNetworks.Clear();
forwardedHeadersOptions.KnownProxies.Clear();
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("127.0.0.0"), 8));
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("10.0.0.0"), 8));
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("172.16.0.0"), 12));
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("192.168.0.0"), 16));
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.IPv6Loopback, 128));
forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(IPAddress.Parse("fc00::"), 7));
app.UseForwardedHeaders(forwardedHeadersOptions);

// Tự động Migration & Seed thực đơn nhà hàng ASA Ocean Dining
await PosDbInitializer.SeedAsync(app.Services);

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.Use(async (context, next) =>
{
    string? incoming = context.Request.Headers["X-Correlation-Id"].FirstOrDefault()?.Trim();
    if (!string.IsNullOrWhiteSpace(incoming) &&
        incoming.Length <= 64 &&
        incoming.All(ch => char.IsLetterOrDigit(ch) || ch is '-' or '_' or '.'))
    {
        context.TraceIdentifier = incoming;
    }

    string traceId = context.TraceIdentifier;
    context.Response.OnStarting(() =>
    {
        context.Response.Headers["X-Correlation-Id"] = traceId;
        return Task.CompletedTask;
    });

    await next();
});

app.UseMiddleware<PosExceptionMiddleware>();
// Không bật UseCors ở đây vì ApiGateway (Port 5000) đã quản lý CORS tập trung
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", async (PosDbContext db, CancellationToken cancellationToken) =>
{
    bool canConnect = await db.Database.CanConnectAsync(cancellationToken);
    return canConnect
        ? Results.Ok(new { service = "ASA_PMS.FoodOrder.API", status = "Healthy", database = "Connected" })
        : Results.Json(
            new { service = "ASA_PMS.FoodOrder.API", status = "Unhealthy", database = "Disconnected" },
            statusCode: StatusCodes.Status503ServiceUnavailable);
});

app.MapControllers();

app.Run();