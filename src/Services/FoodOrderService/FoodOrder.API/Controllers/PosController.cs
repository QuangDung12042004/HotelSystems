using FoodOrder.API.Data;
using FoodOrder.API.DTOs;
using FoodOrder.API.Entities;
using FoodOrder.API.Messaging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FoodOrder.API.Controllers;

[ApiController]
[Route("api/pos")] // Khớp chính xác với "Path": "/api/pos/{**catch-all}" trong ApiGateway
[Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
public class PosController : ControllerBase
{
    private readonly PosDbContext _context;
    private readonly IRabbitMqProducer _rabbitMqProducer;
    private readonly IHotelChargeFallbackClient? _hotelFallbackClient;
    private readonly ILogger<PosController> _logger;

    public PosController(
        PosDbContext context,
        IRabbitMqProducer rabbitMqProducer,
        ILogger<PosController> logger,
        IHotelChargeFallbackClient? hotelFallbackClient = null)
    {
        _context = context;
        _rabbitMqProducer = rabbitMqProducer;
        _hotelFallbackClient = hotelFallbackClient;
        _logger = logger;
    }

    // 0. Thực đơn công khai cho Website Khách hàng (ASA Ocean Dining)
    [AllowAnonymous]
    [HttpGet("menu/public")]
    public async Task<IActionResult> GetPublicMenu(CancellationToken cancellationToken)
    {
        var items = await _context.MenuItems
            .AsNoTracking()
            .Where(m => m.IsAvailable)
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .Select(m => new PublicMenuItemDto(m.Id, m.Code, m.Name, m.Category, m.Description, m.Price))
            .ToListAsync(cancellationToken);

        return Ok(items);
    }

    // 1. Lấy thực đơn nhà hàng đang bán
    [HttpGet("menu")]
    public async Task<IActionResult> GetMenu(CancellationToken cancellationToken)
    {
        var items = await _context.MenuItems
            .AsNoTracking()
            .Where(m => m.IsAvailable)
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .ToListAsync(cancellationToken);

        return Ok(items);
    }

    // 2. Lấy lịch sử các đơn hàng POS (hỗ trợ lọc trạng thái, hình thức, ngày VN, từ khóa)
    [HttpGet("orders")]
    public async Task<IActionResult> GetRecentOrders(
        [FromQuery] PosOrderStatus? status,
        [FromQuery] PosPaymentMethod? paymentMethod,
        [FromQuery] string? search,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 50,
        CancellationToken cancellationToken = default)
    {
        int safeLimit = Math.Clamp(limit, 1, 200);
        IQueryable<PosOrder> query = _context.PosOrders
            .AsNoTracking()
            .Include(o => o.Items);

        if (status.HasValue)
        {
            query = query.Where(o => o.Status == status.Value);
        }

        if (paymentMethod.HasValue)
        {
            query = query.Where(o => o.PaymentMethod == paymentMethod.Value);
        }

        if (from.HasValue || to.HasValue)
        {
            DateTime fromVn = (from ?? to)!.Value.Date;
            DateTime toVn = (to ?? from)!.Value.Date;
            if (toVn < fromVn) (fromVn, toVn) = (toVn, fromVn);

            DateTime fromUtc = DateTime.SpecifyKind(fromVn.AddHours(-7), DateTimeKind.Utc);
            DateTime toUtcExclusive = DateTime.SpecifyKind(toVn.AddDays(1).AddHours(-7), DateTimeKind.Utc);
            query = query.Where(o => o.CreatedAt >= fromUtc && o.CreatedAt < toUtcExclusive);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            string kw = search.Trim().ToLowerInvariant();
            query = query.Where(o =>
                o.OrderCode.ToLower().Contains(kw) ||
                (o.RoomNumber != null && o.RoomNumber.ToLower().Contains(kw)) ||
                (o.TableNumber != null && o.TableNumber.ToLower().Contains(kw)) ||
                (o.GuestName != null && o.GuestName.ToLower().Contains(kw)) ||
                o.CreatedBy.ToLower().Contains(kw) ||
                (o.Note != null && o.Note.ToLower().Contains(kw)));
        }

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Take(safeLimit)
            .ToListAsync(cancellationToken);

        return Ok(orders);
    }

    // 2b. Thống kê doanh thu & vận hành bếp POS theo ngày Việt Nam (mặc định: hôm nay)
    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken)
    {
        DateTime vnToday = DateTime.UtcNow.AddHours(7).Date;
        DateTime fromVn = from?.Date ?? vnToday;
        DateTime toVn = to?.Date ?? fromVn;
        if (toVn < fromVn) (fromVn, toVn) = (toVn, fromVn);

        DateTime fromUtc = DateTime.SpecifyKind(fromVn.AddHours(-7), DateTimeKind.Utc);
        DateTime toUtcExclusive = DateTime.SpecifyKind(toVn.AddDays(1).AddHours(-7), DateTimeKind.Utc);

        var orders = await _context.PosOrders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CreatedAt >= fromUtc && o.CreatedAt < toUtcExclusive)
            .ToListAsync(cancellationToken);

        var activeOrders = orders.Where(o => o.Status != PosOrderStatus.Cancelled).ToList();

        decimal totalRevenue = activeOrders.Sum(o => o.TotalAmount);
        decimal cashRevenue = activeOrders
            .Where(o => o.PaymentMethod == PosPaymentMethod.Cash)
            .Sum(o => o.TotalAmount);
        decimal chargeToRoomRevenue = activeOrders
            .Where(o => o.PaymentMethod == PosPaymentMethod.ChargeToRoom)
            .Sum(o => o.TotalAmount);
        decimal totalDiscount = activeOrders.Sum(o => o.DiscountAmount);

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

        var summary = new PosSummaryResponse(
            FromDateVn: fromVn,
            ToDateVn: toVn,
            TotalRevenue: totalRevenue,
            CashRevenue: cashRevenue,
            ChargeToRoomRevenue: chargeToRoomRevenue,
            TotalDiscount: totalDiscount,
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

        return Ok(summary);
    }

    // 3. Tạo đơn đồ ăn & Tự động bắn RabbitMQ nếu chọn ChargeToRoom
    [HttpPost("orders")]
    public async Task<IActionResult> CreateOrder(
        [FromBody] CreatePosOrderRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Items is null || request.Items.Count == 0)
            return BadRequest(new { message = "Vui lòng chọn ít nhất 1 món ăn." });

        if (request.DiscountAmount < 0)
            return BadRequest(new { message = "Số tiền giảm giá không được âm." });

        if (request.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
            (!request.BookingId.HasValue || request.BookingId == Guid.Empty))
        {
            return BadRequest(new { message = "Thanh toán treo vào phòng bắt buộc phải truyền BookingId." });
        }

        // Gộp các dòng trùng MenuItemId và kiểm tra số lượng hợp lệ
        var groupedItems = request.Items
            .GroupBy(i => i.MenuItemId)
            .Select(g => new { MenuItemId = g.Key, Quantity = g.Sum(x => x.Quantity) })
            .ToList();

        if (groupedItems.Any(i => i.Quantity is <= 0 or > 99))
            return BadRequest(new { message = "Số lượng mỗi món phải từ 1 đến 99." });

        var requestedIds = groupedItems.Select(i => i.MenuItemId).ToList();
        var menuDict = await _context.MenuItems
            .AsNoTracking()
            .Where(m => requestedIds.Contains(m.Id) && m.IsAvailable)
            .ToDictionaryAsync(m => m.Id, cancellationToken);

        var orderItems = new List<PosOrderItem>();
        foreach (var itemReq in groupedItems)
        {
            if (!menuDict.TryGetValue(itemReq.MenuItemId, out var menuItem))
                return BadRequest(new { message = $"Không tìm thấy món ăn khả dụng với mã {itemReq.MenuItemId}." });

            orderItems.Add(new PosOrderItem(menuItem.Id, menuItem.Name, menuItem.Price, itemReq.Quantity));
        }

        string staffUsername = User.Identity?.Name
            ?? User.FindFirstValue(ClaimTypes.Name)
            ?? User.FindFirstValue("unique_name")
            ?? "unknown";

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

        await _context.PosOrders.AddAsync(order, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);

        // Nếu chọn treo vào phòng -> Ưu tiên RabbitMQ, tự động fallback sang HTTP trực tiếp về HotelService nếu RabbitMQ chưa bật
        string? syncWarning = null;
        string syncChannel = order.PaymentMethod == PosPaymentMethod.ChargeToRoom ? "Pending" : "NotRequired";
        if (order.PaymentMethod == PosPaymentMethod.ChargeToRoom && order.BookingId.HasValue)
        {
            syncChannel = await SyncChargeToHotelAsync(order, cancellationToken);
            if (syncChannel == "Failed")
            {
                syncWarning = "Đơn đã lưu tại POS nhưng chưa kết nối được RabbitMQ lẫn HotelService. Vui lòng bấm Đồng bộ lại sau.";
            }

            await _context.SaveChangesAsync(cancellationToken);
        }

        return StatusCode(StatusCodes.Status201Created, new
        {
            order.Id,
            order.OrderCode,
            order.SubTotal,
            order.DiscountAmount,
            order.TotalAmount,
            Status = order.Status,
            PaymentMethod = order.PaymentMethod.ToString(),
            SyncStatus = order.SyncStatus.ToString(),
            SyncChannel = syncChannel,
            Warning = syncWarning
        });
    }

    // 4. Cập nhật trạng thái bếp / phục vụ (Pending -> Preparing -> Served -> Completed)
    [HttpPut("orders/{id:guid}/status")]
    public async Task<IActionResult> UpdateOrderStatus(
        Guid id,
        [FromBody] UpdatePosOrderStatusRequest request,
        CancellationToken cancellationToken)
    {
        var order = await _context.PosOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, cancellationToken);

        if (order is null)
            return NotFound(new { message = "Không tìm thấy đơn POS." });

        order.UpdateStatus(request.Status);
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(order);
    }

    // 5. Hủy đơn hàng POS (chặn hủy đơn treo phòng đã đồng bộ sang HotelService)
    [HttpPut("orders/{id:guid}/cancel")]
    public async Task<IActionResult> CancelOrder(
        Guid id,
        [FromBody] CancelPosOrderRequest? request,
        CancellationToken cancellationToken)
    {
        var order = await _context.PosOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, cancellationToken);

        if (order is null)
            return NotFound(new { message = "Không tìm thấy đơn POS." });

        order.Cancel(request?.Reason);
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(order);
    }

    // Lấy toàn bộ thực đơn (kể cả món đang tạm ẩn) cho quản lý
    [Authorize(Roles = "Admin,Manager")]
    [HttpGet("menu/all")]
    public async Task<IActionResult> GetAllMenu(CancellationToken ct)
    {
        var items = await _context.MenuItems
            .AsNoTracking()
            .OrderBy(m => m.Category)
            .ThenBy(m => m.Code)
            .ToListAsync(ct);

        return Ok(items);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("menu")]
    public async Task<IActionResult> CreateMenuItem([FromBody] CreateMenuItemRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Code) || string.IsNullOrWhiteSpace(req.Name) || req.Price < 0)
            return BadRequest(new { message = "Mã món, tên món không được trống và giá phải >= 0." });

        string code = req.Code.Trim().ToUpperInvariant();
        if (await _context.MenuItems.AnyAsync(m => m.Code == code, ct))
            return BadRequest(new { message = $"Mã món '{code}' đã tồn tại." });

        var item = new MenuItem(code, req.Name, req.Price, req.Category, req.Description);
        await _context.MenuItems.AddAsync(item, ct);
        await _context.SaveChangesAsync(ct);
        return StatusCode(StatusCodes.Status201Created, item);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("menu/{id:guid}")]
    public async Task<IActionResult> UpdateMenuItem(Guid id, [FromBody] UpdateMenuItemRequest req, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Name) || req.Price < 0)
            return BadRequest(new { message = "Tên món không được trống và giá phải >= 0." });

        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (item is null) return NotFound(new { message = "Không tìm thấy món ăn." });

        item.Update(req.Name, req.Price, req.Category, req.Description);
        await _context.SaveChangesAsync(ct);
        return Ok(item);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("menu/{id:guid}/availability")]
    public async Task<IActionResult> ToggleMenuAvailability(
        Guid id, [FromBody] ToggleMenuAvailabilityRequest req, CancellationToken ct)
    {
        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (item is null) return NotFound(new { message = "Không tìm thấy món ăn." });

        item.SetAvailability(req.IsAvailable);
        await _context.SaveChangesAsync(ct);
        return NoContent();
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpDelete("menu/{id:guid}")]
    public async Task<IActionResult> DeleteMenuItem(Guid id, CancellationToken ct)
    {
        var item = await _context.MenuItems.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (item is null) return NotFound(new { message = "Không tìm thấy món ăn." });

        bool usedInOrders = await _context.PosOrderItems.AnyAsync(i => i.MenuItemId == id, ct);
        if (usedInOrders)
        {
            return BadRequest(new
            {
                message = "Món ăn này đã phát sinh trong lịch sử hóa đơn nên không thể xóa vĩnh viễn. Vui lòng chuyển sang trạng thái 'Tạm ẩn'."
            });
        }

        _context.MenuItems.Remove(item);
        await _context.SaveChangesAsync(ct);
        return NoContent();
    }

    // Đồng bộ lại các đơn POS treo phòng bị lỗi RabbitMQ (SyncStatus = PublishFailed)
    [HttpPost("orders/{id:guid}/retry-sync")]
    public async Task<IActionResult> RetrySyncOrder(Guid id, CancellationToken ct)
    {
        var order = await _context.PosOrders.FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null) return NotFound(new { message = "Không tìm thấy đơn POS." });

        if (order.Status == PosOrderStatus.Cancelled)
            return BadRequest(new { message = "Đơn hàng đã hủy nên không thể đồng bộ sang HotelService." });

        if (order.PaymentMethod != PosPaymentMethod.ChargeToRoom || !order.BookingId.HasValue)
            return BadRequest(new { message = "Chỉ đơn treo vào phòng mới cần đồng bộ RabbitMQ." });

        if (order.SyncStatus == OrderSyncStatus.Published)
            return Ok(new { order.OrderCode, SyncStatus = order.SyncStatus.ToString(), message = "Đơn đã được đồng bộ trước đó." });

        string channel = await SyncChargeToHotelAsync(order, ct);
        await _context.SaveChangesAsync(ct);

        if (channel != "Failed")
        {
            return Ok(new
            {
                order.OrderCode,
                SyncStatus = order.SyncStatus.ToString(),
                SyncChannel = channel
            });
        }

        return StatusCode(StatusCodes.Status503ServiceUnavailable,
            new { message = "Không thể đồng bộ đơn sang RabbitMQ hoặc HotelService. Vui lòng kiểm tra kết nối và thử lại." });
    }

    // Đồng bộ hàng loạt tất cả các đơn treo phòng đang bị lỗi sync trước đó
    [HttpPost("orders/retry-failed")]
    public async Task<IActionResult> RetryAllFailedOrders(CancellationToken ct)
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
            string channel = await SyncChargeToHotelAsync(order, ct);
            if (channel != "Failed") succeeded++;
            else failed++;
        }

        await _context.SaveChangesAsync(ct);

        return Ok(new
        {
            total = failedOrders.Count,
            succeeded,
            failed
        });
    }

    private async Task<string> SyncChargeToHotelAsync(PosOrder order, CancellationToken ct)
    {
        var chargeEvent = new PosOrderChargedEvent(
            EventId: Guid.NewGuid(),
            OrderId: order.Id, // Consumer & HTTP Fallback bên HotelService chống trùng theo OrderId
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
            string authHeader = Request?.Headers.Authorization.ToString() ?? string.Empty;
            bool synced = await _hotelFallbackClient.TrySyncRoomChargeAsync(chargeEvent, authHeader, ct);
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
