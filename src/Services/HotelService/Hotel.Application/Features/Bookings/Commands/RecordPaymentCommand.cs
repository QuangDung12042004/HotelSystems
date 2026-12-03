using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record RecordPaymentCommand(
    Guid BookingId,
    decimal Amount,
    PaymentMethod Method,
    PaymentType Type,
    string RecordedBy,
    string? Note = null,
    string? TransactionRef = null) : IRequest<Guid>;

public class RecordPaymentCommandValidator : AbstractValidator<RecordPaymentCommand>
{
    public RecordPaymentCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.Amount)
            .GreaterThan(0).WithMessage("Số tiền thanh toán phải lớn hơn 0.");

        RuleFor(x => x.Method)
            .IsInEnum().WithMessage("Phương thức thanh toán không hợp lệ.");

        RuleFor(x => x.Type)
            .IsInEnum().WithMessage("Loại giao dịch thanh toán không hợp lệ.");

        RuleFor(x => x.RecordedBy)
            .NotEmpty().WithMessage("Người ghi nhận thanh toán không được để trống.")
            .MaximumLength(50).WithMessage("Tên nhân viên tối đa 50 ký tự.");

        RuleFor(x => x.TransactionRef)
            .MaximumLength(100).WithMessage("Mã giao dịch tối đa 100 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.TransactionRef));

        RuleFor(x => x.Note)
            .MaximumLength(500).WithMessage("Ghi chú tối đa 500 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Note));
    }
}

internal class RecordPaymentCommandHandler : IRequestHandler<RecordPaymentCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IBookingNotificationService? _notificationService;

    public RecordPaymentCommandHandler(
        IUnitOfWork unitOfWork,
        IBookingNotificationService? notificationService = null)
    {
        _unitOfWork = unitOfWork;
        _notificationService = notificationService;
    }

    public async Task<Guid> Handle(RecordPaymentCommand request, CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        var payment = new Payment(
            booking.Id,
            request.Amount,
            request.Method,
            request.Type,
            request.RecordedBy,
            request.Note,
            request.TransactionRef);

        booking.RecordPayment(payment);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_notificationService is not null && booking.GuestId.HasValue)
        {
            var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
            if (!string.IsNullOrWhiteSpace(guest?.Email))
            {
                var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken);
                await _notificationService.QueuePaymentReceiptAsync(
                    guest.Email,
                    booking,
                    room?.RoomNumber ?? string.Empty,
                    payment,
                    cancellationToken);
            }
        }

        return payment.Id;
    }
}
