using FluentValidation;
using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record RejectBookingPaymentCommand(
    Guid BookingId,
    Guid PaymentId,
    string RejectedBy,
    string? Reason = null) : IRequest;

public class RejectBookingPaymentCommandValidator : AbstractValidator<RejectBookingPaymentCommand>
{
    public RejectBookingPaymentCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");
        RuleFor(x => x.PaymentId)
            .NotEmpty().WithMessage("Mã giao dịch thanh toán không được để trống.");
        RuleFor(x => x.RejectedBy)
            .NotEmpty().WithMessage("Thông tin nhân viên từ chối không được để trống.");
        RuleFor(x => x.Reason)
            .MaximumLength(250).WithMessage("Lý do từ chối tối đa 250 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Reason));
    }
}

internal sealed class RejectBookingPaymentCommandHandler : IRequestHandler<RejectBookingPaymentCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;

    public RejectBookingPaymentCommandHandler(IUnitOfWork unitOfWork, IClock clock)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task Handle(RejectBookingPaymentCommand request, CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        booking.RejectPayment(request.PaymentId, request.RejectedBy, request.Reason, _clock.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
