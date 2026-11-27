using FoodOrder.API.Entities;
using Microsoft.EntityFrameworkCore;

namespace FoodOrder.API.Data.Migrations;

public static class PosDbInitializer
{
    private static readonly (string Code, string Name, decimal Price, string Category, string Description)[] DefaultCatalog =
    {
        ("KV-01", "Gỏi Cuốn Tôm Thịt Hữu Cơ", 95000m, "Khai vị", "Tôm sú tươi cuốn cùng rau mầm Đà Lạt và nước chấm đậu phộng rang thủ công."),
        ("KV-02", "Súp Bào Ngư Hải Sâm", 185000m, "Khai vị", "Nước dùng gà hầm 12 giờ thanh ngọt cùng bào ngư non và nấm đông cô."),
        ("PHO-01", "Phở Bò Đặc Biệt", 85000m, "Món chính", "Nước dùng xương ống ninh 24 giờ, thịt bò thăn mềm và thảo mộc truyền thống."),
        ("COM-01", "Cơm Chiên Hải Sản", 120000m, "Món chính", "Cơm hạt tơi vàng ươm đảo chảo lửa lớn cùng tôm sú, mực ống và trứng cá chuồn."),
        ("HS-01", "Tôm Hùm Nướng Bơ Tỏi Mỹ Khê", 680000m, "Hải sản", "Tôm hùm bông đánh bắt trong ngày nướng bơ Pháp, tỏi phi vàng và tiêu xanh Phú Quốc."),
        ("HS-02", "Cá Hồi Na Uy Áp Chảo Sốt Chanh Dây", 320000m, "Hải sản", "Phi lê cá hồi áp chảo da giòn ăn kèm măng tây nướng và sốt chanh dây sánh mịn."),
        ("DRK-01", "Nước Ép Cam Tươi", 55000m, "Đồ uống", "Cam Vinh vắt nguyên chất 100%, giữ trọn vị thanh mát bên bờ biển."),
        ("DRK-02", "Bia Tiger Lon", 45000m, "Đồ uống", "Ướp lạnh sâu ở 2°C, phục vụ kèm ly pha lê ướp sương."),
        ("DRK-03", "Cocktail ASA Sunset Signature", 165000m, "Đồ uống", "Rượu Rum ủ gỗ sồi hòa quyện chanh dây, xoài chín và hương thảo tươi."),
        ("TM-01", "Bánh Mousse Xoài Cát Hòa Lộc", 90000m, "Tráng miệng", "Lớp mousse mịn tan làm từ xoài chín mọng kết hợp cốt bánh hạnh nhân.")
    };

    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<PosDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<PosDbContext>>();

        try
        {
            await context.Database.MigrateAsync();

            var existingItems = await context.MenuItems.ToListAsync();
            if (existingItems.Count == 0)
            {
                var menu = DefaultCatalog
                    .Select(x => new MenuItem(x.Code, x.Name, x.Price, x.Category, x.Description))
                    .ToList();

                await context.MenuItems.AddRangeAsync(menu);
                await context.SaveChangesAsync();
                logger.LogInformation("Đã khởi tạo {Count} món ăn mẫu 5 danh mục cho FoodOrder (POS).", menu.Count);
                return;
            }

            // Bổ sung Category & Description cho 4 món cũ nếu DB đã khởi tạo từ phiên bản trước
            bool dirty = false;
            var existingByCode = existingItems.ToDictionary(m => m.Code, StringComparer.OrdinalIgnoreCase);

            foreach (var def in DefaultCatalog)
            {
                if (existingByCode.TryGetValue(def.Code, out var existingItem))
                {
                    if (string.IsNullOrWhiteSpace(existingItem.Description))
                    {
                        existingItem.EnsureMetadata(def.Category, def.Description);
                        dirty = true;
                    }
                }
            }

            // Nếu DB hiện chỉ có đúng bộ 4 món cơ bản ban đầu -> tự động mở rộng thêm 6 món đặc sản mới
            var legacyCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "PHO-01", "COM-01", "DRK-01", "DRK-02" };
            if (existingItems.Count <= 4 && existingItems.All(m => legacyCodes.Contains(m.Code)))
            {
                var additions = DefaultCatalog
                    .Where(x => !existingByCode.ContainsKey(x.Code))
                    .Select(x => new MenuItem(x.Code, x.Name, x.Price, x.Category, x.Description))
                    .ToList();

                if (additions.Count > 0)
                {
                    await context.MenuItems.AddRangeAsync(additions);
                    dirty = true;
                }
            }

            if (dirty)
            {
                await context.SaveChangesAsync();
                logger.LogInformation("Đã nâng cấp danh mục & bổ sung thực đơn nhà hàng ASA Ocean Dining.");
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Lỗi khi khởi tạo dữ liệu mẫu cho ASA_PMS_PosDb.");
        }
    }
}
