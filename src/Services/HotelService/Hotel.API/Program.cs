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
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddApplication();
builder.Services.AddSignalR();
builder.Services.AddSingleton<IRealtimeNotifier, SignalRRealtimeNotifier>();
builder.Services.AddInfrastructure(builder.Configuration);
string secretKey = builder.Configuration["JwtSettings:SecretKey"] ?? throw new InvalidOperationException("JWT Secret Key is not configured.");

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
                if (string.Equals(role, "Guest", StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }

                string? sub = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? context.Principal?.FindFirstValue("sub");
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
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
};
forwardedHeadersOptions.KnownNetworks.Clear();
forwardedHeadersOptions.KnownProxies.Clear();
app.UseForwardedHeaders(forwardedHeadersOptions);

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
