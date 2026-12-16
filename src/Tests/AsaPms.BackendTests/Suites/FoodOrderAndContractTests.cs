using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using FoodOrder.API.Entities;
using FoodOrder.API.Middleware;
using Hotel.Domain.Entities;
using Hotel.Infrastructure.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.IdentityModel.Tokens;
using FoodPosEvent = FoodOrder.API.Messaging.PosOrderChargedEvent;
using HotelPosEvent = Hotel.Infrastructure.Messaging.PosOrderChargedEvent;
using FoodPosCancelEvent = FoodOrder.API.Messaging.PosOrderCancelledEvent;
using HotelPosCancelEvent = Hotel.Infrastructure.Messaging.PosOrderCancelledEvent;

namespace AsaPms.BackendTests.Suites;

public static class FoodOrderAndContractTests
{
    private const string SharedJwtSecret = "K9#mP2$vX7@nL4!qR8&zT5wB3!cH6@dF";

    public static Task RegisterAsync(TestSuiteRunner.TestContext t)
    {
        t.Test("MenuItem: sets category, description, defaults & guards invalid prices", () =>
        {
            var dish = new MenuItem("hs-01", " Tôm Hùm Nướng ", 680000m, "Hải sản", "Bơ tỏi Mỹ Khê");
            Assert.Equal("HS-01", dish.Code);
            Assert.Equal("Tôm Hùm Nướng", dish.Name);
            Assert.Equal("Hải sản", dish.Category);
            Assert.Equal("Bơ tỏi Mỹ Khê", dish.Description);
            Assert.True(dish.IsAvailable);

            var fallbackCat = new MenuItem("com-02", "Cơm chiên", 95000m);
            Assert.Equal(MenuItem.DefaultCategory, fallbackCat.Category);
            fallbackCat.EnsureMetadata("Khai vị", "Món khai vị nhẹ");
            Assert.Equal("Khai vị", fallbackCat.Category);

            dish.SetAvailability(false);
            Assert.False(dish.IsAvailable);

            Assert.Throws<ArgumentException>(() => new MenuItem("", "Test", 10000m));
            Assert.Throws<ArgumentException>(() => new MenuItem("T1", "Test", -1m));
        });

        t.Test("PosOrder: computes VN OrderCode, SubTotal, Discount, TotalAmount & SyncStatus", () =>
        {
            var items = new List<PosOrderItem>
            {
                new(Guid.NewGuid(), "Phở Bò", 85000m, 2),
                new(Guid.NewGuid(), "Nước Ép Cam", 55000m, 1)
            };

            var cashOrder = new PosOrder(
                PosPaymentMethod.Cash,
                bookingId: null,
                roomNumber: null,
                createdBy: "cashier",
                items: items,
                tableNumber: "Bàn 05",
                guestName: "Anh Tuấn",
                note: "Ít hành",
                discountAmount: 25000m);

            string expectedPrefix = $"POS-{DateTime.UtcNow.AddHours(7):yyyyMMdd}-";
            Assert.True(cashOrder.OrderCode.StartsWith(expectedPrefix, StringComparison.Ordinal));
            Assert.Equal(225000m, cashOrder.SubTotal);
            Assert.Equal(25000m, cashOrder.DiscountAmount);
            Assert.Equal(200000m, cashOrder.TotalAmount);
            Assert.Equal(PosOrderStatus.Pending, cashOrder.Status);
            Assert.Equal(OrderSyncStatus.NotRequired, cashOrder.SyncStatus);

            Assert.Throws<ArgumentException>(
                () => new PosOrder(PosPaymentMethod.Cash, null, null, "cashier", items, discountAmount: 300000m),
                "giảm giá");

            Assert.Throws<ArgumentException>(
                () => new PosOrder(PosPaymentMethod.ChargeToRoom, null, "101", "cashier", items),
                "BookingId");
        });

        t.Test("PosOrder: kitchen lifecycle Pending -> Preparing -> Served -> Completed", () =>
        {
            var items = new List<PosOrderItem> { new(Guid.NewGuid(), "Cơm Hải Sản", 120000m, 1) };
            var order = new PosOrder(PosPaymentMethod.Cash, null, null, "cashier", items);

            order.UpdateStatus(PosOrderStatus.Preparing);
            Assert.Equal(PosOrderStatus.Preparing, order.Status);

            order.UpdateStatus(PosOrderStatus.Served);
            Assert.Equal(PosOrderStatus.Served, order.Status);

            order.UpdateStatus(PosOrderStatus.Completed);
            Assert.Equal(PosOrderStatus.Completed, order.Status);

            Assert.Throws<InvalidOperationException>(
                () => order.UpdateStatus(PosOrderStatus.Preparing),
                "hoàn tất");
        });

        t.Test("PosOrder: allows cancelling Cash/FailedSync orders, blocks cancelling Published ChargeToRoom order", () =>
        {
            var items = new List<PosOrderItem> { new(Guid.NewGuid(), "Cocktail", 165000m, 2) };

            // 1. Cash order có thể hủy
            var cashOrder = new PosOrder(PosPaymentMethod.Cash, null, null, "cashier", items);
            cashOrder.Cancel("Khách đổi ý");
            Assert.Equal(PosOrderStatus.Cancelled, cashOrder.Status);
            Assert.Equal("Khách đổi ý", cashOrder.CancelReason);

            // 2. ChargeToRoom nhưng chưa sync thành công -> vẫn hủy được
            var failedSyncOrder = new PosOrder(PosPaymentMethod.ChargeToRoom, Guid.NewGuid(), "201", "cashier", items);
            Assert.Equal(OrderSyncStatus.PublishFailed, failedSyncOrder.SyncStatus);
            failedSyncOrder.Cancel("Lỗi đồng bộ cần hủy");
            Assert.Equal(PosOrderStatus.Cancelled, failedSyncOrder.Status);

            // 3. ChargeToRoom đã Published RabbitMQ -> bắt buộc chặn hủy tại POS
            var syncedOrder = new PosOrder(PosPaymentMethod.ChargeToRoom, Guid.NewGuid(), "201", "cashier", items);
            syncedOrder.MarkAsPublished();
            Assert.Equal(OrderSyncStatus.Published, syncedOrder.SyncStatus);

            Assert.Throws<InvalidOperationException>(
                () => syncedOrder.Cancel("Thử hủy sai"),
                "RabbitMQ");
        });

        t.TestAsync("PosExceptionMiddleware: translates domain/app exceptions to structured JSON HTTP status codes", async () =>
        {
            static async Task<(int StatusCode, string Body)> InvokeMiddlewareAsync(Exception exToThrow)
            {
                var ctx = new DefaultHttpContext();
                ctx.Response.Body = new MemoryStream();
                var mw = new PosExceptionMiddleware(
                    _ => Task.FromException(exToThrow),
                    NullLogger<PosExceptionMiddleware>.Instance);

                await mw.InvokeAsync(ctx);
                ctx.Response.Body.Position = 0;
                using var reader = new StreamReader(ctx.Response.Body, Encoding.UTF8);
                return (ctx.Response.StatusCode, await reader.ReadToEndAsync());
            }

            var (s400, b400) = await InvokeMiddlewareAsync(new ArgumentException("Thiếu món ăn"));
            Assert.Equal(400, s400);
            using (var doc = JsonDocument.Parse(b400))
            {
                Assert.Equal(400, doc.RootElement.GetProperty("status").GetInt32());
                Assert.Equal("Thiếu món ăn", doc.RootElement.GetProperty("message").GetString());
                Assert.True(doc.RootElement.TryGetProperty("traceId", out _), "PosExceptionMiddleware payload must include traceId");
            }

            var (s409, b409) = await InvokeMiddlewareAsync(new InvalidOperationException("Đơn đã hoàn tất"));
            Assert.Equal(409, s409);
            using (var doc = JsonDocument.Parse(b409))
            {
                Assert.Equal(409, doc.RootElement.GetProperty("status").GetInt32());
                Assert.Equal("Đơn đã hoàn tất", doc.RootElement.GetProperty("message").GetString());
            }

            var (s404, b404) = await InvokeMiddlewareAsync(new KeyNotFoundException("Không tìm thấy"));
            Assert.Equal(404, s404);
            using (var doc = JsonDocument.Parse(b404))
            {
                Assert.Equal(404, doc.RootElement.GetProperty("status").GetInt32());
                Assert.Equal("Không tìm thấy", doc.RootElement.GetProperty("message").GetString());
            }

            var (s500, _) = await InvokeMiddlewareAsync(new Exception("boom"));
            Assert.Equal(500, s500);
        });

        t.Test("Cross-Service Contract: FoodOrder PosOrderChargedEvent deserializes cleanly into Hotel PosOrderChargedEvent", () =>
        {
            var bookingId = Guid.NewGuid();
            var orderId = Guid.NewGuid();
            var evt = new FoodPosEvent(
                EventId: Guid.NewGuid(),
                OrderId: orderId,
                OrderCode: "POS-20261127-ABC123",
                BookingId: bookingId,
                RoomNumber: "201",
                TotalAmount: 485000m,
                OccurredAtUtc: DateTime.UtcNow);

            string json = JsonSerializer.Serialize(evt);
            var consumed = JsonSerializer.Deserialize<HotelPosEvent>(
                json,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            Assert.NotNull(consumed);
            Assert.Equal(evt.EventId, consumed!.EventId);
            Assert.Equal(evt.OrderId, consumed.OrderId);
            Assert.Equal(evt.OrderCode, consumed.OrderCode);
            Assert.Equal(evt.BookingId, consumed.BookingId);
            Assert.Equal(evt.RoomNumber, consumed.RoomNumber);
            Assert.Equal(evt.TotalAmount, consumed.TotalAmount);
        });

        t.Test("Cross-Service Contract: FoodOrder PosOrderCancelledEvent deserializes cleanly into Hotel PosOrderCancelledEvent & refund-authorized Cancel works", () =>
        {
            var bookingId = Guid.NewGuid();
            var orderId = Guid.NewGuid();
            var cancelEvt = new FoodPosCancelEvent(
                EventId: Guid.NewGuid(),
                OrderId: orderId,
                OrderCode: "POS-20261215-REF001",
                BookingId: bookingId,
                RoomNumber: "201",
                RefundAmount: 330000m,
                Reason: "Khách hủy món trước khi chế biến",
                OccurredAtUtc: DateTime.UtcNow);

            string json = JsonSerializer.Serialize(cancelEvt);
            var consumed = JsonSerializer.Deserialize<HotelPosCancelEvent>(
                json,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            Assert.NotNull(consumed);
            Assert.Equal(cancelEvt.EventId, consumed!.EventId);
            Assert.Equal(cancelEvt.OrderId, consumed.OrderId);
            Assert.Equal(cancelEvt.OrderCode, consumed.OrderCode);
            Assert.Equal(cancelEvt.BookingId, consumed.BookingId);
            Assert.Equal(cancelEvt.RefundAmount, consumed.RefundAmount);
            Assert.Equal(cancelEvt.Reason, consumed.Reason);

            var items = new List<PosOrderItem> { new(Guid.NewGuid(), "Cocktail", 165000m, 2) };
            var syncedOrder = new PosOrder(PosPaymentMethod.ChargeToRoom, bookingId, "201", "cashier", items);
            syncedOrder.MarkAsPublished();
            syncedOrder.Cancel("Đã đồng bộ hoàn tiền sang hóa đơn phòng", allowPublishedRoomRefund: true);
            Assert.Equal(PosOrderStatus.Cancelled, syncedOrder.Status);
        });

        t.Test("Cross-Service Security: JWT from Hotel.API passes FoodOrder.API TokenValidationParameters", () =>
        {
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["JwtSettings:SecretKey"] = SharedJwtSecret,
                    ["JwtSettings:Issuer"] = "ASA_PMS_Hotel",
                    ["JwtSettings:Audience"] = "ASA_PMS_Clients",
                    ["JwtSettings:ExpirationMinutes"] = "60"
                })
                .Build();

            var generator = new JwtTokenGenerator(config);
            var user = new AppUser("cashier01", BCrypt.Net.BCrypt.HashPassword("123456"), "Thu Ngân 1", "Cashier");
            string token = generator.GenerateToken(user);

            var handler = new JwtSecurityTokenHandler();
            var validationParams = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = "ASA_PMS_Hotel",
                ValidAudience = "ASA_PMS_Clients",
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(SharedJwtSecret)),
                NameClaimType = ClaimTypes.Name,
                RoleClaimType = ClaimTypes.Role,
                ClockSkew = TimeSpan.Zero
            };

            var principal = handler.ValidateToken(token, validationParams, out _);
            Assert.Equal("cashier01", principal.Identity?.Name);
            Assert.True(principal.IsInRole("Cashier"));
        });

        t.Test("Gateway & API Contract: POST /api/bookings/public/cancel is exposed with strict-auth YARP route", () =>
        {
            string? srcRoot = FindSrcRoot();
            Assert.True(srcRoot is not null, "Could not locate ASA src root directory.");

            string gatewayConfigPath = Path.Combine(srcRoot!, "ApiGateway", "appsettings.json");
            using var doc = JsonDocument.Parse(File.ReadAllText(gatewayConfigPath));
            var routes = doc.RootElement.GetProperty("ReverseProxy").GetProperty("Routes");
            Assert.True(
                routes.TryGetProperty("bookings-public-cancel-route", out var cancelRoute),
                "Missing YARP route 'bookings-public-cancel-route' in ApiGateway/appsettings.json");
            Assert.Equal("hotel-cluster", cancelRoute.GetProperty("ClusterId").GetString());
            Assert.Equal("strict-auth", cancelRoute.GetProperty("RateLimiterPolicy").GetString());
            Assert.Equal("/api/bookings/public/cancel", cancelRoute.GetProperty("Match").GetProperty("Path").GetString());

            string controllerPath = Path.Combine(srcRoot!, "Services", "HotelService", "Hotel.API", "Controllers", "BookingsController.cs");
            string controllerSource = File.ReadAllText(controllerPath);
            Assert.True(
                controllerSource.Contains("[HttpPost(\"public/cancel\")]", StringComparison.Ordinal),
                "BookingsController must expose [HttpPost(\"public/cancel\")]");
            Assert.True(
                controllerSource.Contains("CancelPublicBookingCommand", StringComparison.Ordinal),
                "BookingsController must dispatch CancelPublicBookingCommand");
        });

        t.Test("Gateway & API Contract: /api/guests CRM endpoints and YARP guests-route are wired", () =>
        {
            string? srcRoot = FindSrcRoot();
            Assert.True(srcRoot is not null, "Could not locate ASA src root directory.");

            string gatewayConfigPath = Path.Combine(srcRoot!, "ApiGateway", "appsettings.json");
            using var doc = JsonDocument.Parse(File.ReadAllText(gatewayConfigPath));
            var routes = doc.RootElement.GetProperty("ReverseProxy").GetProperty("Routes");
            Assert.True(
                routes.TryGetProperty("guests-route", out var guestsRoute),
                "Missing YARP route 'guests-route' in ApiGateway/appsettings.json");
            Assert.Equal("hotel-cluster", guestsRoute.GetProperty("ClusterId").GetString());
            Assert.Equal("/api/guests/{**catch-all}", guestsRoute.GetProperty("Match").GetProperty("Path").GetString());

            string guestsControllerPath = Path.Combine(srcRoot!, "Services", "HotelService", "Hotel.API", "Controllers", "GuestsController.cs");
            Assert.True(File.Exists(guestsControllerPath), "GuestsController.cs must exist.");
        });

        t.Test("Gateway & Resilience Contract: Phase 2 rate-limit routes, correlation ID & exception middleware contracts", () =>
        {
            string? srcRoot = FindSrcRoot();
            Assert.True(srcRoot is not null, "Could not locate ASA src root directory.");

            string gatewayConfigPath = Path.Combine(srcRoot!, "ApiGateway", "appsettings.json");
            using var doc = JsonDocument.Parse(File.ReadAllText(gatewayConfigPath));
            var routes = doc.RootElement.GetProperty("ReverseProxy").GetProperty("Routes");

            Assert.True(routes.TryGetProperty("bookings-public-lookup-route", out var lookupRoute));
            Assert.Equal("public-lookup", lookupRoute.GetProperty("RateLimiterPolicy").GetString());

            Assert.True(routes.TryGetProperty("guests-public-change-password-route", out var changePwdRoute));
            Assert.Equal("strict-auth", changePwdRoute.GetProperty("RateLimiterPolicy").GetString());

            Assert.True(routes.TryGetProperty("webhooks-vietqr-route", out var webhookRoute));
            Assert.Equal("webhook-ingest", webhookRoute.GetProperty("RateLimiterPolicy").GetString());

            string asaMwPath = Path.Combine(srcRoot!, "Services", "HotelService", "Hotel.API", "Middlewares", "AsaExceptionMiddleware.cs");
            string asaMwSource = File.ReadAllText(asaMwPath);
            Assert.True(asaMwSource.Contains("case KeyNotFoundException", StringComparison.Ordinal));
            Assert.True(asaMwSource.Contains("traceId = context.TraceIdentifier", StringComparison.Ordinal));
        });

        return Task.CompletedTask;
    }

    private static string? FindSrcRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (Directory.Exists(Path.Combine(dir.FullName, "ApiGateway")) &&
                Directory.Exists(Path.Combine(dir.FullName, "Services")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        return null;
    }
}
