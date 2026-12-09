using Microsoft.AspNetCore.HttpOverrides;
using System.Text.Json;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// 1. Nạp cấu hình định tuyến YARP
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// 2. Cấu hình CORS tập trung tại Gateway (hỗ trợ cấu hình động cho Production/Docker)
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
var csvOrigins = (builder.Configuration["Cors:AllowedOriginsCsv"] ?? string.Empty)
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

var allowedOrigins = configuredOrigins
    .Concat(csvOrigins)
    .Select(origin => origin.Trim().TrimEnd('/'))
    .Where(origin => !string.IsNullOrWhiteSpace(origin))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

if (allowedOrigins.Length == 0)
{
    allowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("GatewayCors", policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            var allowedSet = new HashSet<string>(allowedOrigins, StringComparer.OrdinalIgnoreCase);
            policy.SetIsOriginAllowed(origin =>
                allowedSet.Contains(origin.TrimEnd('/')) ||
                (Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
                 (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps) &&
                 (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
                  uri.Host.Equals("127.0.0.1", StringComparison.Ordinal))))
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
        else
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
    });
});

// 3. Cấu hình Rate Limiting phân tách theo từng địa chỉ IP của Client
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // Trả về JSON tiếng Việt chuẩn khi vượt ngưỡng gọi API
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        context.HttpContext.Response.Headers.RetryAfter = "60";

        var payload = new
        {
            status = 429,
            message = "Bạn đang gửi yêu cầu quá nhanh. Vui lòng đợi 1 phút rồi thử lại.",
            timestamp = DateTime.UtcNow
        };

        await context.HttpContext.Response.WriteAsync(
            JsonSerializer.Serialize(payload),
            cancellationToken);
    };

    // Chính sách nghiêm ngặt cho API nhạy cảm (Auth / Public Booking): tối đa 5 request / phút / IP / endpoint
    // Phân vùng theo IP + Path để đăng nhập (/api/auth/login) không ăn mất quota của đặt phòng/cọc công khai
    options.AddPolicy("strict-auth", httpContext =>
    {
        string ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        string path = httpContext.Request.Path.Value?.TrimEnd('/').ToLowerInvariant() ?? string.Empty;
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"{ip}:{path}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            });
    });

    // Chính sách tiêu chuẩn cho API Nghiệp vụ (Rooms, Bookings, POS): tối đa 60 request / phút / IP
    options.AddPolicy("standard-api", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 2
            }));
});

var app = builder.Build();

var forwardedHeadersOptions = new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
};
forwardedHeadersOptions.KnownNetworks.Clear();
forwardedHeadersOptions.KnownProxies.Clear();
app.UseForwardedHeaders(forwardedHeadersOptions);

// QUAN TRỌNG: UseCors bắt buộc đặt TRƯỚC UseRateLimiter để mã lỗi 429 vẫn đọc được trên React
app.UseCors("GatewayCors");
app.UseRateLimiter();

app.MapGet("/health", () => Results.Ok(new { service = "ASA_PMS.ApiGateway", status = "Healthy" }));

app.MapReverseProxy();

var configuredUrls = Environment.GetEnvironmentVariable("ASPNETCORE_URLS")
    ?? builder.Configuration["Urls"];

if (string.IsNullOrWhiteSpace(configuredUrls))
{
    app.Run("http://localhost:5000");
}
else
{
    app.Run();
}