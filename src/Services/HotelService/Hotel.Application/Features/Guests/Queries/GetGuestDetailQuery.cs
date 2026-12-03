using Hotel.Application.DTOs;
using Hotel.Domain.Enums;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Queries;

public record GetGuestDetailQuery(Guid Id) : IRequest<GuestDetailDto?>;

internal class GetGuestDetailQueryHandler : IRequestHandler<GetGuestDetailQuery, GuestDetailDto?>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetGuestDetailQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<GuestDetailDto?> Handle(
        GetGuestDetailQuery request,
        CancellationToken cancellationToken)
    {
        var guest = await _unitOfWork.Guests.GetWithBookingsAsync(request.Id, cancellationToken);
        if (guest is null) return null;

        var activeBookings = guest.Bookings
            .Where(b => !b.IsDeleted)
            .OrderByDescending(b => b.CheckInDate)
            .ThenByDescending(b => b.CreatedAt)
            .ToList();

        int totalStays = activeBookings.Count(b =>
            b.Status == BookingStatus.CheckedIn || b.Status == BookingStatus.CheckedOut);

        decimal totalSpent = activeBookings
            .Where(b => b.Status == BookingStatus.CheckedOut)
            .Sum(b => b.TotalAmount);

        var history = activeBookings
            .Select(b => new GuestBookingHistoryItemDto(
                b.Id,
                b.BookingCode,
                b.Room?.RoomNumber ?? string.Empty,
                b.Room?.RoomType?.Name ?? string.Empty,
                b.CheckInDate,
                b.CheckOutDate,
                b.Adults,
                b.Children,
                b.TotalAmount,
                b.Status,
                b.Status.ToString(),
                b.CreatedAt))
            .ToList()
            .AsReadOnly();

        return new GuestDetailDto(
            guest.Id,
            guest.FullName,
            guest.Phone,
            guest.Email,
            guest.IdentityType,
            guest.IdentityType?.ToString(),
            guest.IdentityNumber,
            guest.Nationality,
            guest.DateOfBirth,
            guest.IsVip,
            guest.Notes,
            guest.CreatedAt,
            totalStays,
            totalSpent,
            history);
    }
}
