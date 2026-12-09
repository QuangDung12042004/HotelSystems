using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs;

public record PromoCodeDto(
    Guid Id,
    string Code,
    string Description,
    DiscountType DiscountType,
    decimal DiscountValue,
    decimal? MaxDiscountAmount,
    decimal MinOrderAmount,
    DateTime ValidFromUtc,
    DateTime ValidToUtc,
    int MaxUses,
    int CurrentUses,
    bool IsActive,
    DateTime CreatedAt);

public record PromoValidationResultDto(
    bool IsValid,
    string Code,
    string? Description,
    decimal DiscountAmount,
    string? Message);

public record StayPriceQuoteDto(
    Guid RoomId,
    string RoomNumber,
    int TotalNights,
    int WeekendNights,
    decimal BasePricePerNight,
    decimal BaseRoomTotal,
    decimal WeekendSurchargePercent,
    decimal WeekendSurchargeAmount,
    decimal RoomSubTotal,
    decimal VipDiscountAmount,
    string? PromoCode,
    decimal PromoDiscountAmount,
    string? PromoMessage,
    decimal FinalTotal);
