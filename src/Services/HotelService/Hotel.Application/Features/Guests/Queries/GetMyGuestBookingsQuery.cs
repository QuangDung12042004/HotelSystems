using Hotel.Application.DTOs;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Queries;

public record GetMyGuestBookingsQuery(Guid GuestId) : IRequest<IReadOnlyList<PublicBookingLookupDto>>;

internal class GetMyGuestBookingsQueryHandler
    : IRequestHandler<GetMyGuestBookingsQuery, IReadOnlyList<PublicBookingLookupDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetMyGuestBookingsQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<PublicBookingLookupDto>> Handle(
        GetMyGuestBookingsQuery request,
        CancellationToken cancellationToken)
    {
        var guest = await _unitOfWork.Guests.GetWithBookingsAsync(request.GuestId, cancellationToken);
        if (guest is null)
        {
            return Array.Empty<PublicBookingLookupDto>();
        }

        string maskedPhone = guest.Phone.Length <= 4
            ? "****"
            : new string('*', guest.Phone.Length - 4) + guest.Phone[^4..];

        return guest.Bookings
            .Where(b => !b.IsDeleted)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new PublicBookingLookupDto
            {
                Id = b.Id,
                BookingCode = b.BookingCode,
                RoomNumber = b.Room?.RoomNumber ?? string.Empty,
                RoomTypeName = b.Room?.RoomType?.Name ?? string.Empty,
                GuestName = b.GuestName,
                MaskedPhone = maskedPhone,
                CheckInDate = b.CheckInDate,
                CheckOutDate = b.CheckOutDate,
                PricePerNight = b.PricePerNight,
                PosCharges = b.PosCharges,
                TotalAmount = b.TotalAmount,
                PaidAmount = b.PaidAmount,
                PendingDepositAmount = b.PendingDepositAmount,
                Status = b.Status,
                CreatedAt = b.CreatedAt,
                CheckInDeadlineUtc = b.CheckInDeadlineUtc,
                HoldExtensionMinutes = b.HoldExtensionMinutes,
                HoldNote = b.HoldNote
            })
            .ToList()
            .AsReadOnly();
    }
}
