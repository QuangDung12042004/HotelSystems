using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hotel.Infrastructure.Persistence;

public static class DbInitializer
{
    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<HotelDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<HotelDbContext>>();
        var environment = scope.ServiceProvider.GetService<IHostEnvironment>();
        var configuration = scope.ServiceProvider.GetService<IConfiguration>();
        bool isDevelopment = environment is null || environment.IsDevelopment();

        try
        {
            // Tự động chạy Migration nếu Database chưa được tạo
            await context.Database.MigrateAsync();

            // 1. Seed tài khoản theo môi trường (Production không seed mật khẩu yếu 123456)
            if (isDevelopment)
            {
                var users = new (string UserName, string FullName, string Role)[]
                {
                    ("admin", "Admin", "Admin"),
                    ("manager", "Quản Lý Khách Sạn (Manager)", "Manager"),
                    ("letan", "Lương Quang Dũng (Lễ Tân)", "Receptionist"),
                };

                foreach (var (userName, fullName, role) in users)
                {
                    var exists = await context.Users.IgnoreQueryFilters().AnyAsync(u => u.UserName == userName);
                    if (exists) continue;

                    await context.Users.AddAsync(new AppUser(
                        userName: userName,
                        passwordHash: passwordHasher.HashPassword("123456"),
                        fullName: fullName,
                        role: role));
                    logger.LogInformation("Đã tạo tài khoản mẫu: {UserName}/123456", userName);
                }
                await context.SaveChangesAsync();
            }
            else
            {
                bool hasAnyUser = await context.Users.IgnoreQueryFilters().AnyAsync();
                if (!hasAnyUser)
                {
                    string? adminPassword = configuration?["SeedSettings:AdminPassword"]?.Trim();
                    string adminUserName = string.IsNullOrWhiteSpace(configuration?["SeedSettings:AdminUserName"])
                        ? "admin"
                        : configuration!["SeedSettings:AdminUserName"]!.Trim();
                    string adminFullName = string.IsNullOrWhiteSpace(configuration?["SeedSettings:AdminFullName"])
                        ? "System Administrator"
                        : configuration!["SeedSettings:AdminFullName"]!.Trim();

                    if (!string.IsNullOrWhiteSpace(adminPassword) && adminPassword.Length >= 8)
                    {
                        await context.Users.AddAsync(new AppUser(
                            userName: adminUserName,
                            passwordHash: passwordHasher.HashPassword(adminPassword),
                            fullName: adminFullName,
                            role: "Admin"));
                        await context.SaveChangesAsync();
                        logger.LogInformation("Đã khởi tạo tài khoản Admin Production ({UserName}).", adminUserName);
                    }
                    else
                    {
                        logger.LogWarning(
                            "Môi trường Production chưa cấu hình SeedSettings:AdminPassword (>= 8 ký tự). Bỏ qua tạo Admin mặc định.");
                    }
                }
            }

            // 2. Seed 10 hạng phòng đa dạng (thiếu mã nào thì bổ sung mã đó, giữ nguyên dữ liệu cũ)
            var roomTypeSeeds = new (string Code, string Name, int MaxOccupancy, decimal Price)[]
            {
                ("GDN", "Garden Retreat Deluxe", 2, 1200000),
                ("DLX", "Deluxe Ocean View", 2, 1450000),
                ("STR", "Stream Side Bungalow", 2, 1750000),
                ("POL", "Infinity Pool Terrace", 2, 1950000),
                ("OCN", "Horizon Deluxe Suite", 2, 2150000),
                ("VLY", "Misty Valley Premier", 3, 2350000),
                ("ZEN", "Onsen Zen Sanctuary", 2, 2750000),
                ("FAM", "Family Pine Residence", 4, 3200000),
                ("SUT", "President VIP Suite", 4, 3800000),
                ("PRE", "Presidential Forest Villa", 6, 6500000),
            };

            foreach (var (code, name, maxOccupancy, price) in roomTypeSeeds)
            {
                if (await context.RoomTypes.IgnoreQueryFilters().AnyAsync(t => t.Code == code)) continue;
                await context.RoomTypes.AddAsync(new RoomType(code, name, maxOccupancy, price));
                logger.LogInformation("Đã tạo hạng phòng mẫu: {Code} - {Name}", code, name);
            }
            await context.SaveChangesAsync();

            // 3. Seed đủ 5 tầng × 10 loại phòng = 50 phòng vật lý (101..110, ..., 501..510)
            var seededCodes = roomTypeSeeds.Select(x => x.Code).ToList();
            var typeMap = await context.RoomTypes.IgnoreQueryFilters()
                .Where(t => seededCodes.Contains(t.Code))
                .ToDictionaryAsync(t => t.Code, t => t);

            var existingRoomNumbers = (await context.Rooms.IgnoreQueryFilters()
                .Select(r => r.RoomNumber)
                .ToListAsync())
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            for (int floor = 1; floor <= 5; floor++)
            {
                for (int idx = 0; idx < roomTypeSeeds.Length; idx++)
                {
                    var seed = roomTypeSeeds[idx];
                    if (!typeMap.TryGetValue(seed.Code, out var rt)) continue;

                    string roomNumber = $"{floor}{(idx + 1):D2}";
                    if (existingRoomNumbers.Contains(roomNumber)) continue;

                    decimal floorAdjustedPrice = seed.Price + (floor - 1) * 100000m;
                    await context.Rooms.AddAsync(new Room(rt.Id, roomNumber, floor, floorAdjustedPrice));
                    existingRoomNumbers.Add(roomNumber);
                }
            }
            await context.SaveChangesAsync();

            // 4. Seed 2 mã giảm giá mẫu nếu bảng PromoCodes chưa có dữ liệu
            if (!await context.PromoCodes.IgnoreQueryFilters().AnyAsync())
            {
                DateTime nowUtc = DateTime.UtcNow;
                await context.PromoCodes.AddRangeAsync(
                    new PromoCode(
                        code: "ASA10",
                        description: "Giảm 10% tối đa 500.000đ cho đơn từ 1.000.000đ",
                        discountType: DiscountType.Percent,
                        discountValue: 10m,
                        maxDiscountAmount: 500000m,
                        minOrderAmount: 1000000m,
                        validFromUtc: nowUtc.AddDays(-7),
                        validToUtc: nowUtc.AddYears(1),
                        maxUses: 0),
                    new PromoCode(
                        code: "WELCOME200K",
                        description: "Tặng ngay 200.000đ cho khách đặt phòng từ 1.500.000đ",
                        discountType: DiscountType.FixedAmount,
                        discountValue: 200000m,
                        maxDiscountAmount: null,
                        minOrderAmount: 1500000m,
                        validFromUtc: nowUtc.AddDays(-7),
                        validToUtc: nowUtc.AddYears(1),
                        maxUses: 200));
                await context.SaveChangesAsync();
                logger.LogInformation("Đã khởi tạo 2 mã giảm giá mẫu: ASA10, WELCOME200K.");
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Lỗi khi khởi tạo dữ liệu mẫu (Seed Data).");
        }
    }
}
