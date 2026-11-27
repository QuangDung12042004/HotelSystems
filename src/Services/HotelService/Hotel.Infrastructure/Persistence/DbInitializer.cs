using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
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

            // 2. Seed hạng phòng: thiếu mã nào thì tạo mã đó
            var roomTypeSeeds = new (string Code, string Name, int MaxOccupancy, decimal Price)[]
            {
                ("DLX", "Deluxe Ocean View", 2, 1200000),
                ("SUT", "President VIP Suite", 4, 2500000),
            };

            foreach (var (code, name, maxOccupancy, price) in roomTypeSeeds)
            {
                if (await context.RoomTypes.IgnoreQueryFilters().AnyAsync(t => t.Code == code)) continue;
                await context.RoomTypes.AddAsync(new RoomType(code, name, maxOccupancy, price));
                logger.LogInformation("Đã tạo hạng phòng mẫu: {Code}", code);
            }
            await context.SaveChangesAsync();

            // 3. Seed phòng: thiếu số phòng nào thì tạo số phòng đó
            var typeIds = await context.RoomTypes.IgnoreQueryFilters()
                .Where(t => t.Code == "DLX" || t.Code == "SUT")
                .ToDictionaryAsync(t => t.Code, t => t.Id);

            var roomSeeds = new (string TypeCode, string Number, int Floor, decimal Price)[]
            {
                ("DLX", "101", 1, 1200000),
                ("DLX", "102", 1, 1200000),
                ("SUT", "201", 2, 2500000),
            };

            foreach (var (typeCode, number, floor, price) in roomSeeds)
            {
                if (await context.Rooms.IgnoreQueryFilters().AnyAsync(r => r.RoomNumber == number)) continue;
                await context.Rooms.AddAsync(new Room(typeIds[typeCode], number, floor, price));
                logger.LogInformation("Đã tạo phòng mẫu: {Number}", number);
            }
            await context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Lỗi khi khởi tạo dữ liệu mẫu (Seed Data).");
        }
    }
}
