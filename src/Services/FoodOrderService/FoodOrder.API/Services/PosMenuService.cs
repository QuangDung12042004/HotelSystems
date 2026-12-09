using FoodOrder.API.Data;
using FoodOrder.API.DTOs;
using FoodOrder.API.Entities;
using Microsoft.EntityFrameworkCore;

namespace FoodOrder.API.Services;

public interface IPosMenuService
{
    Task<IReadOnlyList<PublicMenuItemDto>> GetPublicMenuAsync(CancellationToken ct = default);
    Task<IReadOnlyList<MenuItem>> GetAvailableMenuAsync(CancellationToken ct = default);
    Task<IReadOnlyList<MenuItem>> GetAllMenuAsync(CancellationToken ct = default);
    Task<MenuItem> CreateMenuItemAsync(CreateMenuItemRequest request, CancellationToken ct = default);
    Task<MenuItem> UpdateMenuItemAsync(Guid id, UpdateMenuItemRequest request, CancellationToken ct = default);
    Task ToggleAvailabilityAsync(Guid id, bool isAvailable, CancellationToken ct = default);
    Task DeleteMenuItemAsync(Guid id, CancellationToken ct = default);
}

public sealed class PosMenuService : IPosMenuService
{
    private readonly PosDbContext _context;

    public PosMenuService(PosDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<PublicMenuItemDto>> GetPublicMenuAsync(CancellationToken ct = default)
    {
        return await _context.MenuItems
            .AsNoTracking()
            .Where(m => m.IsAvailable)
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .Select(m => new PublicMenuItemDto(m.Id, m.Code, m.Name, m.Category, m.Description, m.Price))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<MenuItem>> GetAvailableMenuAsync(CancellationToken ct = default)
    {
        return await _context.MenuItems
            .AsNoTracking()
            .Where(m => m.IsAvailable)
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<MenuItem>> GetAllMenuAsync(CancellationToken ct = default)
    {
        return await _context.MenuItems
            .AsNoTracking()
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .ToListAsync(ct);
    }

    public async Task<MenuItem> CreateMenuItemAsync(CreateMenuItemRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name) || request.Price < 0)
            throw new ArgumentException("Mã món, tên món không được trống và giá phải >= 0.");

        string code = request.Code.Trim().ToUpperInvariant();
        if (await _context.MenuItems.AnyAsync(m => m.Code == code, ct))
            throw new ArgumentException($"Mã món '{code}' đã tồn tại.");

        var item = new MenuItem(code, request.Name, request.Price, request.Category, request.Description);
        await _context.MenuItems.AddAsync(item, ct);
        await _context.SaveChangesAsync(ct);
        return item;
    }

    public async Task<MenuItem> UpdateMenuItemAsync(Guid id, UpdateMenuItemRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || request.Price < 0)
            throw new ArgumentException("Tên món không được trống và giá phải >= 0.");

        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy món ăn.");

        item.Update(request.Name, request.Price, request.Category, request.Description);
        await _context.SaveChangesAsync(ct);
        return item;
    }

    public async Task ToggleAvailabilityAsync(Guid id, bool isAvailable, CancellationToken ct = default)
    {
        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy món ăn.");

        item.SetAvailability(isAvailable);
        await _context.SaveChangesAsync(ct);
    }

    public async Task DeleteMenuItemAsync(Guid id, CancellationToken ct = default)
    {
        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy món ăn.");

        bool usedInOrders = await _context.PosOrderItems.AnyAsync(i => i.MenuItemId == id, ct);
        if (usedInOrders)
        {
            throw new ArgumentException(
                "Món ăn này đã phát sinh trong lịch sử hóa đơn nên không thể xóa vĩnh viễn. Vui lòng chuyển sang trạng thái 'Tạm ẩn'.");
        }

        _context.MenuItems.Remove(item);
        await _context.SaveChangesAsync(ct);
    }
}
