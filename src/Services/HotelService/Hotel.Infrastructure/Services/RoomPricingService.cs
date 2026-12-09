using System.Globalization;
using Hotel.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;

namespace Hotel.Infrastructure.Services;

public sealed class RoomPricingService : IPricingService
{
    public decimal WeekendSurchargePercent { get; }

    public RoomPricingService(IConfiguration configuration)
    {
        string? raw = configuration["PricingSettings:WeekendSurchargePercent"];
        decimal configured = decimal.TryParse(raw, NumberStyles.Number, CultureInfo.InvariantCulture, out decimal parsed)
            ? parsed
            : 0m;
        WeekendSurchargePercent = Math.Clamp(configured, 0m, 200m);
    }

    public StayPricingBreakdown CalculateStayPricing(
        decimal basePricePerNight,
        DateTime checkInDate,
        DateTime checkOutDate)
    {
        DateTime start = checkInDate.Date;
        DateTime end = checkOutDate.Date;
        int totalNights = Math.Max(1, (end - start).Days);
        int weekendNights = 0;

        for (int i = 0; i < totalNights; i++)
        {
            DayOfWeek dow = start.AddDays(i).DayOfWeek;
            if (dow is DayOfWeek.Friday or DayOfWeek.Saturday)
            {
                weekendNights++;
            }
        }

        decimal baseRoomTotal = totalNights * basePricePerNight;
        decimal surcharge = (WeekendSurchargePercent > 0m && weekendNights > 0)
            ? Math.Round(weekendNights * basePricePerNight * (WeekendSurchargePercent / 100m), 0, MidpointRounding.AwayFromZero)
            : 0m;

        return new StayPricingBreakdown(
            totalNights,
            weekendNights,
            basePricePerNight,
            baseRoomTotal,
            WeekendSurchargePercent,
            surcharge,
            baseRoomTotal + surcharge);
    }
}
