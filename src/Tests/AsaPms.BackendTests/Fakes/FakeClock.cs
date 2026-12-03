using Hotel.Application.Common.Interfaces;

namespace AsaPms.BackendTests.Fakes;

public sealed class FakeClock : IClock
{
    public FakeClock(DateTime? initialUtcNow = null, TimeSpan? hotelOffset = null)
    {
        UtcNow = initialUtcNow.HasValue
            ? DateTime.SpecifyKind(initialUtcNow.Value, DateTimeKind.Utc)
            : DateTime.UtcNow;
        HotelUtcOffset = hotelOffset ?? TimeSpan.FromHours(7);
    }

    public DateTime UtcNow { get; set; }

    public TimeSpan HotelUtcOffset { get; set; }

    public DateTime HotelLocalNow => UtcNow + HotelUtcOffset;

    public DateTime HotelToday => HotelLocalNow.Date;

    public void Advance(TimeSpan delta) => UtcNow = UtcNow.Add(delta);

    public void SetUtcNow(DateTime utcNow) => UtcNow = DateTime.SpecifyKind(utcNow, DateTimeKind.Utc);
}
