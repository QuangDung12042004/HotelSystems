using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Exceptions;
using MediatR;

namespace Hotel.Application.Features.Bookings.Queries
{
    public record LookupPublicBookingQuery(string BookingCodeOrId, string GuestPhone)
        : IRequest<PublicBookingLookupDto?>;

    public class LookupPublicBookingQueryHandler
        : IRequestHandler<LookupPublicBookingQuery, PublicBookingLookupDto?>
    {
        private readonly IBookingReadRepository _bookingReadRepository;

        public LookupPublicBookingQueryHandler(IBookingReadRepository bookingReadRepository)
        {
            _bookingReadRepository = bookingReadRepository;
        }

        public async Task<PublicBookingLookupDto?> Handle(
            LookupPublicBookingQuery request,
            CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(request.BookingCodeOrId) ||
                string.IsNullOrWhiteSpace(request.GuestPhone))
            {
                throw new DomainException("Vui lòng nhập mã đặt phòng và số điện thoại đã đăng ký.");
            }

            return await _bookingReadRepository.LookupPublicBookingAsync(
                request.BookingCodeOrId,
                request.GuestPhone,
                cancellationToken);
        }
    }
}
