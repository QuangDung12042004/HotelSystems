namespace Hotel.Application.Common.Interfaces;

public record StayPricingBreakdown(
    int TotalNights,
    int WeekendNights,
    decimal BasePricePerNight,
    decimal BaseRoomTotal,
    decimal WeekendSurchargePercent,
    decimal WeekendSurchargeAmount,
    decimal RoomSubTotal);

public interface IPricingService
{
    decimal WeekendSurchargePercent { get; }
    StayPricingBreakdown CalculateStayPricing(decimal basePricePerNight, DateTime checkInDate, DateTime checkOutDate);
}
