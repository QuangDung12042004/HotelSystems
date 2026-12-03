using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs;

public record FolioItemDto(
    Guid Id,
    FolioItemType Type,
    string TypeName,
    string Description,
    decimal Amount,
    string? ReferenceCode,
    string CreatedBy,
    DateTime CreatedAt);

public record PaymentDto(
    Guid Id,
    decimal Amount,
    PaymentMethod Method,
    string MethodName,
    PaymentType Type,
    string TypeName,
    PaymentStatus Status,
    string StatusName,
    string? TransactionRef,
    string? Note,
    string RecordedBy,
    DateTime PaidAtUtc,
    string? VerifiedBy = null,
    DateTime? VerifiedAtUtc = null);

public record BookingFolioDto(
    Guid BookingId,
    string BookingCode,
    string RoomNumber,
    string RoomTypeName,
    string GuestName,
    string GuestPhone,
    BookingStatus Status,
    string StatusName,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal PendingDepositAmount,
    decimal BalanceDue,
    IReadOnlyList<FolioItemDto> Items,
    IReadOnlyList<PaymentDto> Payments);
