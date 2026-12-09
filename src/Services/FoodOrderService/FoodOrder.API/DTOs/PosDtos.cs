using FoodOrder.API.Entities;

namespace FoodOrder.API.DTOs;

public record OrderItemRequest(Guid MenuItemId, int Quantity);

public record CreatePosOrderRequest(
    PosPaymentMethod PaymentMethod,
    Guid? BookingId,
    string? RoomNumber,
    List<OrderItemRequest> Items,
    string? TableNumber = null,
    string? GuestName = null,
    string? Note = null,
    decimal DiscountAmount = 0);

public record CreateMenuItemRequest(
    string Code,
    string Name,
    decimal Price,
    string? Category = null,
    string? Description = null);

public record UpdateMenuItemRequest(
    string Name,
    decimal Price,
    string? Category = null,
    string? Description = null);

public record ToggleMenuAvailabilityRequest(bool IsAvailable);

public record UpdatePosOrderStatusRequest(PosOrderStatus Status);

public record CancelPosOrderRequest(string? Reason = null);

public record PublicMenuItemDto(
    Guid Id,
    string Code,
    string Name,
    string Category,
    string? Description,
    decimal Price);

public record PosTopDishDto(
    Guid MenuItemId,
    string MenuItemName,
    int TotalQuantity,
    decimal TotalRevenue);

public record PosOrderFilterRequest(
    PosOrderStatus? Status = null,
    PosPaymentMethod? PaymentMethod = null,
    string? Search = null,
    DateTime? From = null,
    DateTime? To = null,
    int Limit = 50);

public record CreatePosOrderResponse(
    Guid Id,
    string OrderCode,
    decimal SubTotal,
    decimal DiscountAmount,
    decimal TotalAmount,
    PosOrderStatus Status,
    string PaymentMethod,
    string SyncStatus,
    string SyncChannel,
    string? Warning);

public record RetrySyncOrderResult(
    bool Succeeded,
    string OrderCode,
    string SyncStatus,
    string? SyncChannel,
    string? Message = null);

public record RetryAllFailedOrdersResponse(
    int Total,
    int Succeeded,
    int Failed);

public record PosSummaryResponse(
    DateTime FromDateVn,
    DateTime ToDateVn,
    decimal TotalRevenue,
    decimal CashRevenue,
    decimal ChargeToRoomRevenue,
    decimal TotalDiscount,
    int TotalOrders,
    int PendingOrders,
    int PreparingOrders,
    int ServedOrders,
    int CompletedOrders,
    int CancelledOrders,
    int FailedSyncOrders,
    List<PosTopDishDto> TopDishes);
