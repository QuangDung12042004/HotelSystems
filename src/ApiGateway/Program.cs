var builder = WebApplication.CreateBuilder(args);

// 1. Nạp cấu hình định tuyến YARP từ appsettings.json
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// 2. Chỉ cấu hình CORS tập trung duy nhất tại cổng vào API Gateway
builder.Services.AddCors(options =>
{
    options.AddPolicy("GatewayCors", policy =>
    {
        policy.WithOrigins("http://localhost:5173")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

app.UseCors("GatewayCors");

// 3. Điểm kiểm tra sức khỏe (Health Check) nhanh cho Gateway
app.MapGet("/health", () => Results.Ok(new { service = "ASA_PMS.ApiGateway", status = "Running" }));

// 4. Kích hoạt chuyển tiếp Reverse Proxy
app.MapReverseProxy();

// Cố định cổng 5000 khớp với baseURL trong WebClient/src/api/axiosClient.ts
app.Run("http://localhost:5000");