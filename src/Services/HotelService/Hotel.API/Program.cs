using Hotel.API.Hubs;
using Hotel.API.Middlewares;
using Hotel.API.Services;
using Hotel.Application;
using Hotel.Application.Common.Interfaces;
using Hotel.Infrastructure;
using Hotel.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Net;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddApplication();
builder.Services.AddSignalR();
builder.Services.AddSingleton<IRealtimeNotifier, SignalRRealtimeNotifier>();
builder.Services.AddInfrastructure(builder.Configuration);
const string DevJwtSecretFallback = "K9#mP2$vX7@nL4!qR8&zT5wB3!cH6@dF";
const string DevVietQrSecretFallback = "asa-vietqr-dev-secret-change-in-prod";

string secretKey = builder.Configuration["JwtSettings:SecretKey"] ?? throw new InvalidOperationException("JWT Secret Key is not configured.");
if (!builder.Environment.IsDevelopment())
{
    if (string.IsNullOrWhiteSpace(secretKey) ||
        secretKey.Length < 32 ||
        string.Equals(secretKey, DevJwtSecretFallback, StringComparison.Ordinal))
    {
        throw new InvalidOperationException(
            "Production startup blocked: JwtSettings:SecretKey must be overridden via environment variable with at least 32 characters.");
    }

    string? webhookSecret = builder.Configuration["WebhookSettings:VietQrSecret"]?.Trim();
    if (string.IsNullOrWhiteSpace(webhookSecret) ||
        webhookSecret.Length < 24 ||
        string.Equals(webhookSecret, DevVietQrSecretFallback, StringComparison.Ordinal))
    {
        throw new InvalidOperationException(
            "Production startup blocked: WebhookSettings:VietQrSecret must be overridden via environment variable with at least 24 characters.");
    }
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
            IssuerSigningKey = new SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(secretKey)),
            RoleClaimType = ClaimTypes.Role,
            ClockSkew = TimeSpan.Zero // Optional: Set clock skew to zero for immediate expiration
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                // Allow JWT token to be passed in the query string for SignalR connections
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/hotel"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            },
            OnTokenValidated = async context =>
            {
                string? role = context.Principal?.FindFirstValue(ClaimTypes.Role);
                string? sub = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? context.Principal?.FindFirstValue("sub");

                if (string.Equals(role, "Guest", StringComparison.OrdinalIgnoreCase))
                {
                    if (!Guid.TryParse(sub, out Guid guestId))
                    {
                        context.Fail("Token không chứa mã khách hàng hợp lệ.");
                        return;
                    }

                    var guestDb = context.HttpContext.RequestServices.GetRequiredService<HotelDbContext>();
                    bool guestActive = await guestDb.Guests
                        .AsNoTracking()
                        .AnyAsync(g => g.Id == guestId && !g.IsDeleted && g.PasswordHash != null, context.HttpContext.RequestAborted);
                    if (!guestActive)
                    {
                        context.Fail("Tài khoản khách hàng không còn tồn tại hoặc đã bị vô hiệu hóa.");
                    }
                    return;
                }
                if (!Guid.TryParse(sub, out Guid userId))
                {
                    context.Fail("Token không chứa mã nhân viên hợp lệ.");
                    return;
                }

                var db = context.HttpContext.RequestServices.GetRequiredService<HotelDbContext>();
                var user = await db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId)
                    .Select(u => new { u.IsActive, u.Role })
                    .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                if (user is null || !user.IsActive)
                {
                    context.Fail("Tài khoản nhân viên đã bị khóa hoặc không còn tồn tại.");
                    return;
                }

                if (!string.Equals(user.Role, role, StringComparison.OrdinalIgnoreCase))
                {
                    context.Fail("Vai trò tài khoản đã thay đổi. Vui lòng đăng nhập lại.");
                }
            }
        };
    });

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Hotel API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Dán chuỗi AccessToken vừa lấy từ API Login vào đây (không cần gõ chữ Bearer)."
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference
                    {
                        Type = ReferenceType.SecurityScheme,
                        Id = "Bearer"
                    }
                },
                Array.Empty<string>()
            }
        });
});

var app = builder.Build();
await Hotel.Infrastructure.Persistence.DbInitializer.SeedAsync(app.Services);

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

app.UseMiddleware<AsaExceptionMiddleware>();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Không bật UseCors ở đây vì ApiGateway (Port 5000) đã quản lý CORS tập trung
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", async (HotelDbContext db, CancellationToken cancellationToken) =>
{
    bool canConnect = await db.Database.CanConnectAsync(cancellationToken);
    return canConnect
        ? Results.Ok(new { service = "ASA_PMS.Hotel.API", status = "Healthy", database = "Connected" })
        : Results.Json(
            new { service = "ASA_PMS.Hotel.API", status = "Unhealthy", database = "Disconnected" },
            statusCode: StatusCodes.Status503ServiceUnavailable);
});

app.MapControllers();
app.MapHub<HotelHubs>("/hubs/hotel");

app.Run();
