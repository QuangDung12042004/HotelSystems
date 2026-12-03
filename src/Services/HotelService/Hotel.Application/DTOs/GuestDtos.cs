using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs;

public record GuestSummaryDto(
    Guid Id,
    string FullName,
    string Phone,
    string? Email,
    IdentityType? IdentityType,
    string? IdentityTypeName,
    string? IdentityNumber,
    string Nationality,
    DateTime? DateOfBirth,
    bool IsVip,
    string? Notes,
    DateTime CreatedAt);

public record GuestBookingHistoryItemDto(
    Guid BookingId,
    string BookingCode,
    string RoomNumber,
    string RoomTypeName,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    int Adults,
    int Children,
    decimal TotalAmount,
    BookingStatus Status,
    string StatusName,
    DateTime CreatedAt);

public record GuestDetailDto(
    Guid Id,
    string FullName,
    string Phone,
    string? Email,
    IdentityType? IdentityType,
    string? IdentityTypeName,
    string? IdentityNumber,
    string Nationality,
    DateTime? DateOfBirth,
    bool IsVip,
    string? Notes,
    DateTime CreatedAt,
    int TotalStaysCount,
    decimal TotalSpent,
    IReadOnlyList<GuestBookingHistoryItemDto> Bookings);

public record GuestAuthResultDto(
    Guid GuestId,
    string FullName,
    string Phone,
    string? Email,
    bool IsVip,
    string AccessToken);
