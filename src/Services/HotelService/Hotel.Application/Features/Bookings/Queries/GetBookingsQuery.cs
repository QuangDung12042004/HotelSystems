using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using MediatR;

namespace Hotel.Application.Features.Bookings.Queries;

public record GetBookingsQuery(int? Status = null, string? Keyword = null)
    : IRequest<IReadOnlyList<BookingSummaryDto>>;

public class GetBookingsQueryHandler
    : IRequestHandler<GetBookingsQuery, IReadOnlyList<BookingSummaryDto>>
{
    private readonly IBookingReadRepository _bookingReadRepository;

    public GetBookingsQueryHandler(IBookingReadRepository bookingReadRepository)
    {
        _bookingReadRepository = bookingReadRepository;
    }

    public async Task<IReadOnlyList<BookingSummaryDto>> Handle(
        GetBookingsQuery request,
        CancellationToken cancellationToken)
    {
        return await _bookingReadRepository.GetBookingsAsync(
            request.Status,
            request.Keyword,
            cancellationToken);
    }
}