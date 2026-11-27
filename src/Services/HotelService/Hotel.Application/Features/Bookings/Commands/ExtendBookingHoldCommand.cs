using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record ExtendBookingHoldCommand(Guid BookingId, int Minutes = 60, string? Note = null) : IRequest;

public class ExtendBookingHoldCommandHandler : IRequestHandler<ExtendBookingHoldCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public ExtendBookingHoldCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task Handle(ExtendBookingHoldCommand request, CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetByIdAsync(request.BookingId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy đơn đặt phòng {request.BookingId}.");

        booking.ExtendHold(request.Minutes, request.Note);
        _unitOfWork.Bookings.Update(booking);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
