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
using System.Security.Claims;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// 1. Đăng ký Database riêng của POS Service
builder.Services.AddDbContext<PosDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("PosDbConnection")));

// 2. Đăng ký RabbitMQ Producer dưới dạng Singleton (quản lý chung 1 TCP Connection)
builder.Services.AddSingleton<IRabbitMqProducer, RabbitMqProducer>();
builder.Services.AddHttpClient<IHotelChargeFallbackClient, HotelChargeFallbackClient>();
builder.Services.AddScoped<IPosMenuService, PosMenuService>();
builder.Services.AddScoped<IPosOrderService, PosOrderService>();
// 3. Cấu hình xác thực JWT phi trạng thái (dùng chung SecretKey với Hotel.API)
string secretKey = builder.Configuration["JwtSettings:SecretKey"]
    ?? throw new InvalidOperationException("Thiếu cấu hình JwtSettings:SecretKey.");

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
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
};
forwardedHeadersOptions.KnownNetworks.Clear();
forwardedHeadersOptions.KnownProxies.Clear();
app.UseForwardedHeaders(forwardedHeadersOptions);

// Tự động Migration & Seed thực đơn nhà hàng ASA Ocean Dining
await PosDbInitializer.SeedAsync(app.Services);

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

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