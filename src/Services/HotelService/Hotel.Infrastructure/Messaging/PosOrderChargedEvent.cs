namespace Hotel.Infrastructure.Messaging;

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