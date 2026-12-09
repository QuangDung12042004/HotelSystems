using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

/// <summary>
/// Cho phép khách hàng khai báo đặt cọc trực tuyến (VietQR / Chuyển khoản) theo Mã đặt phòng + Số điện thoại.
/// Giao dịch được ghi nhận ở trạng thái PendingVerification và KHÔNG cộng PaidAmount cho đến khi lễ tân xác minh.
/// </summary>
public record SubmitPublicDepositCommand(
    string BookingCodeOrId,
    string GuestPhone,
    decimal Amount,
    PaymentMethod Method = PaymentMethod.VietQr,
    string? TransactionRef = null) : IRequest<PublicBookingLookupDto?>;

public class SubmitPublicDepositCommandValidator : AbstractValidator<SubmitPublicDepositCommand>
{
    public SubmitPublicDepositCommandValidator()
    {
        RuleFor(x => x.BookingCodeOrId)
            .NotEmpty().WithMessage("Vui lòng nhập mã đặt phòng.")
            .MaximumLength(60).WithMessage("Mã đặt phòng không hợp lệ.");

        RuleFor(x => x.GuestPhone)
            .NotEmpty().WithMessage("Vui lòng nhập số điện thoại đã đăng ký.")
            .MaximumLength(25).WithMessage("Số điện thoại không hợp lệ.");

        RuleFor(x => x.Amount)
            .GreaterThan(0).WithMessage("Số tiền đặt cọc phải lớn hơn 0.");

        RuleFor(x => x.TransactionRef)
            .MaximumLength(100).WithMessage("Mã tham chiếu giao dịch tối đa 100 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.TransactionRef));
    }
}

internal class SubmitPublicDepositCommandHandler
    : IRequestHandler<SubmitPublicDepositCommand, PublicBookingLookupDto?>
{
    private readonly IBookingReadRepository _bookingReadRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public SubmitPublicDepositCommandHandler(
        IBookingReadRepository bookingReadRepository,
        IUnitOfWork unitOfWork,
        IClock clock,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _bookingReadRepository = bookingReadRepository;
        _unitOfWork = unitOfWork;
        _clock = clock;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task<PublicBookingLookupDto?> Handle(
        SubmitPublicDepositCommand request,
        CancellationToken cancellationToken)
    {
        var matched = await _bookingReadRepository.LookupPublicBookingAsync(
            request.BookingCodeOrId,
            request.GuestPhone,
            cancellationToken);

        if (matched is null)
        {
            return null;
        }

        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(matched.Id, cancellationToken);
        if (booking is null)
        {
            return null;
        }

        if (booking.Status == BookingStatus.Cancelled || booking.Status == BookingStatus.NoShow)
        {
            throw new DomainException("Đơn đặt phòng đã bị hủy hoặc quá hạn No-show, không thể đặt cọc.");
        }

        if (booking.Status == BookingStatus.CheckedOut)
        {
            throw new DomainException("Đơn đặt phòng đã hoàn tất trả phòng.");
        }

        if (booking.BalanceDue <= 0)
        {
            throw new DomainException("Đơn đặt phòng này đã được thanh toán đủ trước đó.");
        }

        var depositPayment = new Payment(
            booking.Id,
            request.Amount,
            request.Method,
            PaymentType.Deposit,
            recordedBy: "guest-online",
            note: "Khách khai báo chuyển khoản đặt cọc qua VietQR (chờ lễ tân xác minh)",
            transactionRef: request.TransactionRef,
            status: PaymentStatus.PendingVerification,
            paidAtUtc: _clock.UtcNow);

        booking.RecordPayment(depositPayment);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyDepositSubmittedAsync(
                booking.Id,
                booking.BookingCode,
                request.Amount,
                cancellationToken);
        }

        matched.PaidAmount = booking.PaidAmount;
        matched.PendingDepositAmount = booking.PendingDepositAmount;
        matched.Status = booking.Status;
        return matched;
    }
}
