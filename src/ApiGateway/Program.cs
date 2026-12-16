using Microsoft.AspNetCore.HttpOverrides;
using System.Diagnostics;
using System.Net;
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
                  .AllowCredentials()
                  .WithExposedHeaders("X-Correlation-Id");
        }
        else
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials()
                  .WithExposedHeaders("X-Correlation-Id");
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
            traceId = context.HttpContext.TraceIdentifier,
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
        string ip = ResolveClientIp(httpContext);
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

    // Chính sách tra cứu công khai (/api/bookings/public/lookup): chống dò mã booking + SĐT
    options.AddPolicy("public-lookup", httpContext =>
    {
        string ip = ResolveClientIp(httpContext);
        string path = httpContext.Request.Path.Value?.TrimEnd('/').ToLowerInvariant() ?? string.Empty;
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"{ip}:{path}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 15,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            });
    });

    // Chính sách cho cổng Webhook ngân hàng (/api/webhooks/vietqr): chịu tải cao hơn standard-api nhưng vẫn chặn flood
    options.AddPolicy("webhook-ingest", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ResolveClientIp(httpContext),
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 5
            }));

    // Chính sách tiêu chuẩn cho API Nghiệp vụ (Rooms, Bookings, POS): tối đa 60 request / phút / IP
    options.AddPolicy("standard-api", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ResolveClientIp(httpContext),
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 2
            }));
});

var app = builder.Build();

// Chỉ tin cậy X-Forwarded-* đi qua proxy nội bộ (Nginx / Docker bridge / Loopback) để chống giả mạo IP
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

// Gắn và lan truyền X-Correlation-Id xuyên suốt Gateway -> Hotel.API / FoodOrder.API
app.Use(async (context, next) =>
{
    string correlationId = ResolveCorrelationId(context.Request.Headers["X-Correlation-Id"].FirstOrDefault());
    context.TraceIdentifier = correlationId;
    context.Request.Headers["X-Correlation-Id"] = correlationId;
    context.Response.OnStarting(() =>
    {
        context.Response.Headers["X-Correlation-Id"] = correlationId;
        return Task.CompletedTask;
    });

    var sw = Stopwatch.StartNew();
    await next();
    sw.Stop();

    if (!context.Request.Path.StartsWithSegments("/health"))
    {
        int statusCode = context.Response.StatusCode;
        if (statusCode >= 500 || sw.ElapsedMilliseconds >= 1500)
        {
            app.Logger.LogWarning(
                "Gateway HTTP {Method} {Path} -> {StatusCode} trong {ElapsedMs}ms (CorrelationId: {CorrelationId})",
                context.Request.Method,
                context.Request.Path.Value,
                statusCode,
                sw.ElapsedMilliseconds,
                correlationId);
        }
        else
        {
            app.Logger.LogInformation(
                "Gateway HTTP {Method} {Path} -> {StatusCode} trong {ElapsedMs}ms (CorrelationId: {CorrelationId})",
                context.Request.Method,
                context.Request.Path.Value,
                statusCode,
                sw.ElapsedMilliseconds,
                correlationId);
        }
    }
});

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

static string ResolveClientIp(HttpContext httpContext)
{
    // Nếu chạy sau Cloudflare Tunnel -> Nginx -> Gateway, ưu tiên CF-Connecting-IP đã được Cloudflare gán
    string? cfIp = httpContext.Request.Headers["CF-Connecting-IP"].FirstOrDefault()?.Trim();
    if (!string.IsNullOrWhiteSpace(cfIp) && IPAddress.TryParse(cfIp, out var parsedCfIp))
    {
        return parsedCfIp.ToString();
    }

    return httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}

static string ResolveCorrelationId(string? incomingHeader)
{
    if (!string.IsNullOrWhiteSpace(incomingHeader))
    {
        string trimmed = incomingHeader.Trim();
        if (trimmed.Length <= 64 && trimmed.All(ch => char.IsLetterOrDigit(ch) || ch is '-' or '_' or '.'))
        {
            return trimmed;
        }
    }

    return Guid.NewGuid().ToString("N")[..16];
}