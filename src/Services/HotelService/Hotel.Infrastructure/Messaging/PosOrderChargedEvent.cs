namespace Hotel.Infrastructure.Messaging;

public record PosOrderChargedEvent(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal TotalAmount,
    DateTime OccurredAtUtc);