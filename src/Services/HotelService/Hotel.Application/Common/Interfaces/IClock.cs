namespace Hotel.Application.Common.Interfaces;

public interface IClock
{
    DateTime UtcNow { get; }
    DateTime HotelLocalNow { get; }
    DateTime HotelToday { get; }
    TimeSpan HotelUtcOffset { get; }
}
