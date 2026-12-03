using FluentValidation;
using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record VerifyBookingPaymentCommand(
    Guid BookingId,
    Guid PaymentId,
    string VerifiedBy) : IRequest;

public class VerifyBookingPaymentCommandValidator : AbstractValidator<VerifyBookingPaymentCommand>
{
    public VerifyBookingPaymentCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");
        RuleFor(x => x.PaymentId)
            .NotEmpty().WithMessage("Mã giao dịch thanh toán không được để trống.");
        RuleFor(x => x.VerifiedBy)
            .NotEmpty().WithMessage("Thông tin nhân viên xác minh không được để trống.");
    }
}

internal sealed class VerifyBookingPaymentCommandHandler : IRequestHandler<VerifyBookingPaymentCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IBookingNotificationService? _notificationService;

    public VerifyBookingPaymentCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
    }

    public async Task Handle(VerifyBookingPaymentCommand request, CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        var verifiedPayment = booking.VerifyPayment(request.PaymentId, request.VerifiedBy, _clock.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_notificationService is not null && booking.GuestId.HasValue)
        {
            var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
            if (!string.IsNullOrWhiteSpace(guest?.Email))
            {
                await _notificationService.QueuePaymentReceiptAsync(
                    guest.Email,
                    booking,
                    booking.Room?.RoomNumber ?? string.Empty,
                    verifiedPayment,
                    cancellationToken);
            }
        }
    }
}
