namespace FoodOrder.API.Messaging;

// Hợp đồng gói tin giữa FoodOrder Service và Hotel Service
// Lưu ý: EventId và OrderId sẽ được Hotel Service dùng để chống cộng trùng tiền (Idempotency) ở Ngày 11
public record PosOrderChargedEvent(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal TotalAmount,
    DateTime OccurredAtUtc);

public record PosOrderCancelledEvent(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal RefundAmount,
    string? Reason,
    DateTime OccurredAtUtc);