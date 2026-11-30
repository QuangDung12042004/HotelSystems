using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

/// <summary>
/// Allows a guest to self-cancel an eligible Pending or Confirmed booking
/// verified by matching booking code (or GUID) and registered phone number.
/// </summary>
public record CancelPublicBookingCommand(string BookingCodeOrId, string GuestPhone)
    : IRequest<PublicBookingLookupDto?>;

public class CancelPublicBookingCommandHandler
    : IRequestHandler<CancelPublicBookingCommand, PublicBookingLookupDto?>
{
    private readonly IBookingReadRepository _bookingReadRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CancelPublicBookingCommandHandler(
        IBookingReadRepository bookingReadRepository,
        IUnitOfWork unitOfWork)
    {
        _bookingReadRepository = bookingReadRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PublicBookingLookupDto?> Handle(
        CancelPublicBookingCommand request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.BookingCodeOrId))
        {
            throw new DomainException("Vui lòng nhập mã đặt phòng.");
        }

        if (string.IsNullOrWhiteSpace(request.GuestPhone))
        {
            throw new DomainException("Vui lòng nhập số điện thoại đã đăng ký.");
        }

        var matched = await _bookingReadRepository.LookupPublicBookingAsync(
            request.BookingCodeOrId,
            request.GuestPhone,
            cancellationToken);

        if (matched is null)
        {
            return null;
        }

        var booking = await _unitOfWork.Bookings.GetByIdAsync(matched.Id, cancellationToken);
        if (booking is null)
        {
            return null;
        }

        switch (booking.Status)
        {
            case BookingStatus.Cancelled:
                throw new DomainException("Đơn đặt phòng này đã được hủy trước đó.");
            case BookingStatus.CheckedIn:
                throw new DomainException("Đơn đặt phòng đã nhận phòng, không thể tự hủy trực tuyến. Vui lòng liên hệ lễ tân.");
            case BookingStatus.CheckedOut:
                throw new DomainException("Đơn đặt phòng đã trả phòng, không thể hủy.");
        }

        booking.CancelBooking();
        _unitOfWork.Bookings.Update(booking);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        matched.Status = booking.Status;
        return matched;
    }
}
