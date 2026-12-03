using Hotel.Application.Common.Interfaces;

namespace Hotel.Infrastructure.Time;

public sealed class SystemClock : IClock
{
    private static readonly TimeZoneInfo HotelTimeZone = ResolveHotelTimeZone();

    public DateTime UtcNow => DateTime.UtcNow;

    public TimeSpan HotelUtcOffset => HotelTimeZone.GetUtcOffset(UtcNow);

    public DateTime HotelLocalNow => TimeZoneInfo.ConvertTimeFromUtc(UtcNow, HotelTimeZone);

    public DateTime HotelToday => HotelLocalNow.Date;

    private static TimeZoneInfo ResolveHotelTimeZone()
    {
        foreach (string id in new[] { "Asia/Ho_Chi_Minh", "SE Asia Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return TimeZoneInfo.CreateCustomTimeZone(
            "UTC+07",
            TimeSpan.FromHours(7),
            "Vietnam Standard Time",
            "Vietnam Standard Time");
    }
}
