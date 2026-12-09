using Hotel.Application.DTOs;

namespace Hotel.Application.Common.Interfaces;

public interface IBookingReadRepository
{
    Task<IReadOnlyList<BookingSummaryDto>> GetBookingsAsync(
        int? status,
        string? keyword,
        CancellationToken cancellationToken = default);

    Task<PublicBookingLookupDto?> LookupPublicBookingAsync(
        string bookingCodeOrId,
        string guestPhone,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<BookingTimelineItemDto>> GetTimelineAsync(
        DateTime fromDate,
        DateTime toDate,
        CancellationToken cancellationToken = default);
}