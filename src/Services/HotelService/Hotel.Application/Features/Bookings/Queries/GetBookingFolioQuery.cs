using Hotel.Application.DTOs;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Queries;

public record GetBookingFolioQuery(Guid BookingId) : IRequest<BookingFolioDto?>;

internal class GetBookingFolioQueryHandler : IRequestHandler<GetBookingFolioQuery, BookingFolioDto?>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetBookingFolioQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<BookingFolioDto?> Handle(
        GetBookingFolioQuery request,
        CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken);
        if (booking is null) return null;

        var items = booking.FolioItems
            .Where(f => !f.IsDeleted)
            .OrderBy(f => f.CreatedAt)
            .Select(f => new FolioItemDto(
                f.Id,
                f.Type,
                f.Type.ToString(),
                f.Description,
                f.Amount,
                f.ReferenceCode,
                f.CreatedBy,
                f.CreatedAt))
            .ToList()
            .AsReadOnly();

        var payments = booking.Payments
            .Where(p => !p.IsDeleted)
            .OrderBy(p => p.PaidAtUtc)
            .Select(p => new PaymentDto(
                p.Id,
                p.Amount,
                p.Method,
                p.Method.ToString(),
                p.Type,
                p.Type.ToString(),
                p.Status,
                p.Status.ToString(),
                p.TransactionRef,
                p.Note,
                p.RecordedBy,
                p.PaidAtUtc,
                p.VerifiedBy,
                p.VerifiedAtUtc))
            .ToList()
            .AsReadOnly();

        return new BookingFolioDto(
            booking.Id,
            booking.BookingCode,
            booking.Room?.RoomNumber ?? string.Empty,
            booking.Room?.RoomType?.Name ?? string.Empty,
            booking.GuestName,
            booking.GuestPhone,
            booking.Status,
            booking.Status.ToString(),
            booking.CheckInDate,
            booking.CheckOutDate,
            booking.TotalAmount,
            booking.PaidAmount,
            booking.PendingDepositAmount,
            booking.BalanceDue,
            items,
            payments);
    }
}
