using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs;

public record BookingTimelineItemDto(
    Guid BookingId,
    string BookingCode,
    Guid RoomId,
    string GuestName,
    string GuestPhone,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    BookingStatus Status,
    string StatusName,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal PendingDepositAmount,
    decimal BalanceDue);
