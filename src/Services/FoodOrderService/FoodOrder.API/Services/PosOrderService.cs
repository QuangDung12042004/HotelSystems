using FoodOrder.API.Data;
using FoodOrder.API.DTOs;
using FoodOrder.API.Entities;
using FoodOrder.API.Messaging;
using FoodOrder.API.Queries;
using Microsoft.EntityFrameworkCore;

namespace FoodOrder.API.Services;

public interface IPosOrderService
{
    Task<IReadOnlyList<PosOrder>> GetRecentOrdersAsync(PosOrderFilterRequest filter, CancellationToken ct = default);
    Task<PosSummaryResponse> GetSummaryAsync(DateTime? from, DateTime? to, CancellationToken ct = default);
    Task<CreatePosOrderResponse> CreateOrderAsync(
        CreatePosOrderRequest request,
        string staffUsername,
        string? authorizationHeader,
        CancellationToken ct = default);
    Task<PosOrder> UpdateOrderStatusAsync(Guid id, PosOrderStatus status, CancellationToken ct = default);
    Task<PosOrder> CancelOrderAsync(Guid id, string? reason, CancellationToken ct = default, string? authorizationHeader = null);
    Task<RetrySyncOrderResult> RetrySyncOrderAsync(Guid id, string? authorizationHeader, CancellationToken ct = default);
    Task<RetryAllFailedOrdersResponse> RetryAllFailedOrdersAsync(string? authorizationHeader, CancellationToken ct = default);
}

public sealed class PosOrderService : IPosOrderService
{
    private readonly PosDbContext _context;
    private readonly IRabbitMqProducer _rabbitMqProducer;
    private readonly IHotelChargeFallbackClient? _hotelFallbackClient;
    private readonly ILogger<PosOrderService> _logger;

    public PosOrderService(
        PosDbContext context,
        IRabbitMqProducer rabbitMqProducer,
        ILogger<PosOrderService> logger,
        IHotelChargeFallbackClient? hotelFallbackClient = null)
    {
        _context = context;
        _rabbitMqProducer = rabbitMqProducer;
        _hotelFallbackClient = hotelFallbackClient;
        _logger = logger;
    }

    public async Task<IReadOnlyList<PosOrder>> GetRecentOrdersAsync(
        PosOrderFilterRequest filter,
        CancellationToken ct = default)
    {
        int safeLimit = Math.Clamp(filter.Limit, 1, 200);

        return await _context.PosOrders
            .AsNoTracking()
            .Include(o => o.Items)
            .ApplyFilter(filter)
            .OrderByDescending(o => o.CreatedAt)
            .Take(safeLimit)
            .ToListAsync(ct);
    }

    public async Task<PosSummaryResponse> GetSummaryAsync(
        DateTime? from,
        DateTime? to,
        CancellationToken ct = default)
    {
        var range = VietnamDateRange.Resolve(from, to);

        var orders = await _context.PosOrders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CreatedAt >= range.FromUtc && o.CreatedAt < range.ToUtcExclusive)
            .ToListAsync(ct);

        var activeOrders = orders.Where(o => o.Status != PosOrderStatus.Cancelled).ToList();

        var topDishes = activeOrders
            .SelectMany(o => o.Items)
            .GroupBy(i => new { i.MenuItemId, i.MenuItemName })
            .Select(g => new PosTopDishDto(
                g.Key.MenuItemId,
                g.Key.MenuItemName,
                g.Sum(x => x.Quantity),
                g.Sum(x => x.UnitPrice * x.Quantity)))
            .OrderByDescending(d => d.TotalQuantity)
            .ThenByDescending(d => d.TotalRevenue)
            .Take(5)
            .ToList();

        return new PosSummaryResponse(
            FromDateVn: range.FromDateVn,
            ToDateVn: range.ToDateVn,
            TotalRevenue: activeOrders.Sum(o => o.TotalAmount),
            CashRevenue: activeOrders.Where(o => o.PaymentMethod == PosPaymentMethod.Cash).Sum(o => o.TotalAmount),
            ChargeToRoomRevenue: activeOrders.Where(o => o.PaymentMethod == PosPaymentMethod.ChargeToRoom).Sum(o => o.TotalAmount),
            TotalDiscount: activeOrders.Sum(o => o.DiscountAmount),
            TotalOrders: orders.Count,
            PendingOrders: orders.Count(o => o.Status == PosOrderStatus.Pending),
            PreparingOrders: orders.Count(o => o.Status == PosOrderStatus.Preparing),
            ServedOrders: orders.Count(o => o.Status == PosOrderStatus.Served),
            CompletedOrders: orders.Count(o => o.Status == PosOrderStatus.Completed),
            CancelledOrders: orders.Count(o => o.Status == PosOrderStatus.Cancelled),
            FailedSyncOrders: activeOrders.Count(o =>
                o.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
                o.SyncStatus == OrderSyncStatus.PublishFailed),
            TopDishes: topDishes);
    }

    public async Task<CreatePosOrderResponse> CreateOrderAsync(
        CreatePosOrderRequest request,
        string staffUsername,
        string? authorizationHeader,
        CancellationToken ct = default)
    {
        if (request.Items is null || request.Items.Count == 0)
            throw new ArgumentException("Vui lòng chọn ít nhất 1 món ăn.");

        if (request.DiscountAmount < 0)
            throw new ArgumentException("Số tiền giảm giá không được âm.");

        if (request.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
            (!request.BookingId.HasValue || request.BookingId == Guid.Empty))
        {
            throw new ArgumentException("Thanh toán treo vào phòng bắt buộc phải truyền BookingId.");
        }

        var groupedItems = request.Items
            .GroupBy(i => i.MenuItemId)
            .Select(g => new { MenuItemId = g.Key, Quantity = g.Sum(x => x.Quantity) })
            .ToList();

        if (groupedItems.Any(i => i.Quantity is <= 0 or > 99))
            throw new ArgumentException("Số lượng mỗi món phải từ 1 đến 99.");

        var requestedIds = groupedItems.Select(i => i.MenuItemId).ToList();
        var menuDict = await _context.MenuItems
            .AsNoTracking()
            .Where(m => requestedIds.Contains(m.Id) && m.IsAvailable)
            .ToDictionaryAsync(m => m.Id, ct);

        var orderItems = new List<PosOrderItem>();
        foreach (var itemReq in groupedItems)
        {
            if (!menuDict.TryGetValue(itemReq.MenuItemId, out var menuItem))
                throw new ArgumentException($"Không tìm thấy món ăn khả dụng với mã {itemReq.MenuItemId}.");

            orderItems.Add(new PosOrderItem(menuItem.Id, menuItem.Name, menuItem.Price, itemReq.Quantity));
        }

        var order = new PosOrder(
            request.PaymentMethod,
            request.BookingId,
            request.RoomNumber,
            staffUsername,
            orderItems,
            request.TableNumber,
            request.GuestName,
            request.Note,
            request.DiscountAmount);

        await _context.PosOrders.AddAsync(order, ct);
        await _context.SaveChangesAsync(ct);

        string? syncWarning = null;
        string syncChannel = order.PaymentMethod == PosPaymentMethod.ChargeToRoom ? "Pending" : "NotRequired";
        if (order.PaymentMethod == PosPaymentMethod.ChargeToRoom && order.BookingId.HasValue)
        {
            syncChannel = await SyncChargeToHotelAsync(order, authorizationHeader, ct);
            if (syncChannel == "Failed")
            {
                syncWarning = "Đơn đã lưu tại POS nhưng chưa kết nối được RabbitMQ lẫn HotelService. Vui lòng bấm Đồng bộ lại sau.";
            }

            await _context.SaveChangesAsync(ct);
        }

        return new CreatePosOrderResponse(
            order.Id,
            order.OrderCode,
            order.SubTotal,
            order.DiscountAmount,
            order.TotalAmount,
            order.Status,
            order.PaymentMethod.ToString(),
            order.SyncStatus.ToString(),
            syncChannel,
            syncWarning);
    }

    public async Task<PosOrder> UpdateOrderStatusAsync(Guid id, PosOrderStatus status, CancellationToken ct = default)
    {
        var order = await _context.PosOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy đơn POS.");

        order.UpdateStatus(status);
        await _context.SaveChangesAsync(ct);
        return order;
    }

    public async Task<PosOrder> CancelOrderAsync(
        Guid id,
        string? reason,
        CancellationToken ct = default,
        string? authorizationHeader = null)
    {
        var order = await _context.PosOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy đơn POS.");

        if (order.Status == PosOrderStatus.Cancelled)
            throw new InvalidOperationException("Đơn hàng đã được hủy trước đó.");

        if (order.Status == PosOrderStatus.Completed)
            throw new InvalidOperationException("Không thể hủy đơn hàng đã hoàn tất.");

        if (order.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
            order.SyncStatus == OrderSyncStatus.Published &&
            order.BookingId.HasValue)
        {
            var cancelEvent = new PosOrderCancelledEvent(
                EventId: Guid.NewGuid(),
                OrderId: order.Id,
                OrderCode: order.OrderCode,
                BookingId: order.BookingId.Value,
                RoomNumber: order.RoomNumber,
                RefundAmount: order.TotalAmount,
                Reason: string.IsNullOrWhiteSpace(reason) ? "Nhân viên hủy đơn POS" : reason.Trim(),
                OccurredAtUtc: DateTime.UtcNow);

            bool refunded = false;

            if (_hotelFallbackClient is not null)
            {
                var httpResult = await _hotelFallbackClient.TrySyncRoomChargeRefundAsync(
                    cancelEvent,
                    authorizationHeader,
                    ct);

                if (httpResult.RejectedByDomain)
                {
                    throw new InvalidOperationException(
                        httpResult.ErrorMessage ??
                        "Không thể hủy đơn POS vì phòng đã Check-out hoặc không còn lưu trú để trừ hóa đơn phòng.");
                }

                refunded = httpResult.Succeeded;
            }

            if (!refunded)
            {
                try
                {
                    _rabbitMqProducer.PublishRoomChargeRefund(cancelEvent);
                    refunded = true;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(
                        ex,
                        "Không thể đẩy sự kiện hoàn hủy đơn POS {OrderCode} lên RabbitMQ.",
                        order.OrderCode);
                }
            }

            if (!refunded)
            {
                throw new InvalidOperationException(
                    "Không thể đồng bộ hoàn tiền hủy đơn POS sang HotelService lẫn RabbitMQ. Vui lòng thử lại sau.");
            }

            order.Cancel(reason, allowPublishedRoomRefund: true);
            await _context.SaveChangesAsync(ct);
            return order;
        }

        order.Cancel(reason);
        await _context.SaveChangesAsync(ct);
        return order;
    }

    public async Task<RetrySyncOrderResult> RetrySyncOrderAsync(
        Guid id,
        string? authorizationHeader,
        CancellationToken ct = default)
    {
        var order = await _context.PosOrders.FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new KeyNotFoundException("Không tìm thấy đơn POS.");

        if (order.Status == PosOrderStatus.Cancelled)
            throw new ArgumentException("Đơn hàng đã hủy nên không thể đồng bộ sang HotelService.");

        if (order.PaymentMethod != PosPaymentMethod.ChargeToRoom || !order.BookingId.HasValue)
            throw new ArgumentException("Chỉ đơn treo vào phòng mới cần đồng bộ RabbitMQ.");

        if (order.SyncStatus == OrderSyncStatus.Published)
        {
            return new RetrySyncOrderResult(
                Succeeded: true,
                OrderCode: order.OrderCode,
                SyncStatus: order.SyncStatus.ToString(),
                SyncChannel: null,
                Message: "Đơn đã được đồng bộ trước đó.");
        }

        string channel = await SyncChargeToHotelAsync(order, authorizationHeader, ct);
        await _context.SaveChangesAsync(ct);

        if (channel != "Failed")
        {
            return new RetrySyncOrderResult(
                Succeeded: true,
                OrderCode: order.OrderCode,
                SyncStatus: order.SyncStatus.ToString(),
                SyncChannel: channel);
        }

        return new RetrySyncOrderResult(
            Succeeded: false,
            OrderCode: order.OrderCode,
            SyncStatus: order.SyncStatus.ToString(),
            SyncChannel: null,
            Message: "Không thể đồng bộ đơn sang RabbitMQ hoặc HotelService. Vui lòng kiểm tra kết nối và thử lại.");
    }

    public async Task<RetryAllFailedOrdersResponse> RetryAllFailedOrdersAsync(
        string? authorizationHeader,
        CancellationToken ct = default)
    {
        var failedOrders = await _context.PosOrders
            .Where(o =>
                o.Status != PosOrderStatus.Cancelled &&
                o.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
                o.BookingId.HasValue &&
                o.SyncStatus == OrderSyncStatus.PublishFailed)
            .OrderBy(o => o.CreatedAt)
            .ToListAsync(ct);

        int succeeded = 0;
        int failed = 0;
        foreach (var order in failedOrders)
        {
            string channel = await SyncChargeToHotelAsync(order, authorizationHeader, ct);
            if (channel != "Failed") succeeded++;
            else failed++;
        }

        await _context.SaveChangesAsync(ct);
        return new RetryAllFailedOrdersResponse(failedOrders.Count, succeeded, failed);
    }

    private async Task<string> SyncChargeToHotelAsync(PosOrder order, string? authorizationHeader, CancellationToken ct)
    {
        var chargeEvent = new PosOrderChargedEvent(
            EventId: Guid.NewGuid(),
            OrderId: order.Id,
            OrderCode: order.OrderCode,
            BookingId: order.BookingId!.Value,
            RoomNumber: order.RoomNumber,
            TotalAmount: order.TotalAmount,
            OccurredAtUtc: DateTime.UtcNow);

        try
        {
            _rabbitMqProducer.PublishRoomCharge(chargeEvent);
            order.MarkAsPublished();
            return "RabbitMQ";
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không thể đẩy đơn {OrderCode} lên RabbitMQ, chuyển sang HTTP Fallback trực tiếp.", order.OrderCode);
        }

        if (_hotelFallbackClient is not null)
        {
            bool synced = await _hotelFallbackClient.TrySyncRoomChargeAsync(chargeEvent, authorizationHeader, ct);
            if (synced)
            {
                order.MarkAsPublished();
                return "HttpFallback";
            }
        }

        order.MarkAsPublishFailed();
        return "Failed";
    }
}
