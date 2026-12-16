using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

/// <summary>
/// Cho phép khách hàng tự hủy đơn Pending/Confirmed chưa thanh toán và chưa khai báo đặt cọc.
/// </summary>
public record CancelPublicBookingCommand(string BookingCodeOrId, string GuestPhone)
    : IRequest<PublicBookingLookupDto?>;

public class CancelPublicBookingCommandValidator : AbstractValidator<CancelPublicBookingCommand>
{
    public CancelPublicBookingCommandValidator()
    {
        RuleFor(x => x.BookingCodeOrId)
            .NotEmpty().WithMessage("Vui lòng nhập mã đặt phòng.")
            .MaximumLength(60).WithMessage("Mã đặt phòng không hợp lệ.");

        RuleFor(x => x.GuestPhone)
            .NotEmpty().WithMessage("Vui lòng nhập số điện thoại đã đăng ký.")
            .MaximumLength(25).WithMessage("Số điện thoại không hợp lệ.");
    }
}

public class CancelPublicBookingCommandHandler
    : IRequestHandler<CancelPublicBookingCommand, PublicBookingLookupDto?>
{
    private readonly IBookingReadRepository _bookingReadRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IBookingNotificationService? _notificationService;

    public CancelPublicBookingCommandHandler(
        IBookingReadRepository bookingReadRepository,
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null)
    {
        _bookingReadRepository = bookingReadRepository;
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
    }

    public async Task<PublicBookingLookupDto?> Handle(
        CancelPublicBookingCommand request,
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

        // Load kèm Payments để kiểm tra chính xác PendingDepositAmount
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(matched.Id, cancellationToken);
        if (booking is null)
        {
            return null;
        }

        switch (booking.Status)
        {
            case BookingStatus.Cancelled:
                throw new DomainException("Đơn đặt phòng này đã được hủy trước đó.");
            case BookingStatus.NoShow:
                throw new DomainException("Đơn đặt phòng này đã quá hạn nhận phòng (No-show).");
            case BookingStatus.CheckedIn:
                throw new DomainException("Đơn đặt phòng đã nhận phòng, không thể tự hủy trực tuyến. Vui lòng liên hệ lễ tân.");
            case BookingStatus.CheckedOut:
                throw new DomainException("Đơn đặt phòng đã trả phòng, không thể hủy.");
        }

        if (booking.PaidAmount > 0m || booking.PendingDepositAmount > 0m)
        {
            throw new DomainException(
                "Đơn đặt phòng đã có khoản thanh toán hoặc giao dịch đặt cọc đang chờ xác minh, không thể tự hủy trực tuyến. Vui lòng liên hệ lễ tân để được hỗ trợ hoàn cọc.");
        }

        // Hoàn trả lượt sử dụng mã giảm giá (nếu đơn có áp dụng voucher)
        var promoItem = booking.FolioItems.FirstOrDefault(f =>
            !f.IsDeleted &&
            !string.IsNullOrWhiteSpace(f.ReferenceCode) &&
            f.ReferenceCode.StartsWith("PROMO-", StringComparison.OrdinalIgnoreCase));
        if (promoItem is not null)
        {
            string promoCodeText = promoItem.ReferenceCode!["PROMO-".Length..].Trim();
            if (!string.IsNullOrWhiteSpace(promoCodeText))
            {
                var promo = await _unitOfWork.PromoCodes.GetByCodeAsync(promoCodeText, cancellationToken);
                if (promo is not null)
                {
                    promo.ReleaseRedemption();
                    _unitOfWork.PromoCodes.Update(promo);
                }
            }
        }

        booking.CancelBooking(_clock.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_notificationService is not null && booking.GuestId.HasValue)
        {
            var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
            if (!string.IsNullOrWhiteSpace(guest?.Email))
            {
                await _notificationService.QueueBookingCancelledAsync(
                    guest.Email,
                    booking,
                    "Khách hàng tự hủy trực tuyến trên website",
                    cancellationToken);
            }
        }

        matched.Status = booking.Status;
        return matched;
    }
}
