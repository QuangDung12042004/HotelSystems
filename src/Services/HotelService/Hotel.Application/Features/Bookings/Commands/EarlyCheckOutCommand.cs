using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record EarlyCheckOutCommand(
    Guid BookingId,
    DateTime ActualCheckOutDate,
    decimal PenaltyAmount = 0,
    PaymentMethod? PaymentMethod = null,
    string? RecordedBy = null,
    string? TransactionRef = null,
    bool AllowUnpaidCheckOut = false,
    string? RecordedByRole = null) : IRequest;

public class EarlyCheckOutCommandValidator : AbstractValidator<EarlyCheckOutCommand>
{
    public EarlyCheckOutCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.PenaltyAmount)
            .GreaterThanOrEqualTo(0).WithMessage("Phí trả phòng sớm không được âm.");
    }
}

internal sealed class EarlyCheckOutCommandHandler : IRequestHandler<EarlyCheckOutCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IBookingNotificationService? _notificationService;
    private readonly IRealtimeNotifier? _realtimeNotifier;
    private readonly IPricingService? _pricingService;

    public EarlyCheckOutCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null,
        IRealtimeNotifier? realtimeNotifier = null,
        IPricingService? pricingService = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
        _realtimeNotifier = realtimeNotifier;
        _pricingService = pricingService;
    }

    public async Task Handle(EarlyCheckOutCommand request, CancellationToken cancellationToken)
    {
        if (request.AllowUnpaidCheckOut)
        {
            bool isPrivileged = string.Equals(request.RecordedByRole, "Admin", StringComparison.OrdinalIgnoreCase)
                || string.Equals(request.RecordedByRole, "Manager", StringComparison.OrdinalIgnoreCase);
            if (!isPrivileged)
            {
                throw new UnauthorizedAccessException(
                    "Chỉ Quản lý hoặc Admin mới được phép cho khách trả phòng khi chưa thanh toán đủ (Công nợ).");
            }
        }

        string staff = string.IsNullOrWhiteSpace(request.RecordedBy) ? "System" : request.RecordedBy.Trim();
        Booking booking;
        Room room;

        await _unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

            await _unitOfWork.Bookings.LockRoomsForBookingAsync([booking.RoomId], cancellationToken);

            room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new DomainException("Không tìm thấy thông tin phòng.");

            DateTime oldCheckOutDate = booking.CheckOutDate.Date;
            bool hadWeekendSurcharge = booking.FolioItems.Any(f =>
                !f.IsDeleted &&
                string.Equals(f.ReferenceCode, "WEEKEND", StringComparison.OrdinalIgnoreCase));

            booking.ShortenStay(request.ActualCheckOutDate, request.PenaltyAmount, staff);

            // Hoàn lại phụ thu cuối tuần (nếu có) cho những đêm Thứ 6 / Thứ 7 không còn lưu trú
            if (_pricingService is not null && hadWeekendSurcharge && oldCheckOutDate > booking.CheckOutDate.Date)
            {
                var unusedPricing = _pricingService.CalculateStayPricing(
                    booking.PricePerNight,
                    booking.CheckOutDate.Date,
                    oldCheckOutDate);
                if (unusedPricing.WeekendSurchargeAmount > 0m)
                {
                    decimal reversal = Math.Min(unusedPricing.WeekendSurchargeAmount, booking.TotalAmount);
                    if (reversal > 0m)
                    {
                        booking.AddFolioItem(new FolioItem(
                            booking.Id,
                            FolioItemType.Adjustment,
                            $"Hoàn phụ thu cuối tuần ({unusedPricing.WeekendNights} đêm T6/T7 chưa lưu trú)",
                            -reversal,
                            referenceCode: "WEEKEND-ADJ",
                            createdBy: staff));
                    }
                }
            }

            if (request.PaymentMethod.HasValue)
            {
                if (booking.BalanceDue > 0)
                {
                    var settlement = new Payment(
                        booking.Id,
                        booking.BalanceDue,
                        request.PaymentMethod.Value,
                        PaymentType.Settlement,
                        staff,
                        note: "Thanh toán tất toán khi trả phòng sớm",
                        transactionRef: request.TransactionRef,
                        paidAtUtc: _clock.UtcNow);

                    booking.RecordPayment(settlement);
                }
                else if (booking.BalanceDue < 0)
                {
                    var refund = new Payment(
                        booking.Id,
                        Math.Abs(booking.BalanceDue),
                        request.PaymentMethod.Value,
                        PaymentType.Refund,
                        staff,
                        note: "Hoàn trả phần tiền cọc dư do trả phòng sớm",
                        transactionRef: request.TransactionRef,
                        paidAtUtc: _clock.UtcNow);

                    booking.RecordPayment(refund);
                }
            }

            booking.CheckOutGuest(request.AllowUnpaidCheckOut, _clock.UtcNow);
            room.CheckOut();

            if (request.AllowUnpaidCheckOut)
            {
                await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                    staff,
                    request.RecordedByRole ?? "Manager",
                    "UnpaidCheckOutAllowed",
                    "Booking",
                    booking.BookingCode,
                    $"Cho phép trả phòng sớm công nợ đơn {booking.BookingCode} với số dư còn lại {booking.BalanceDue:N0}đ.",
                    occurredAtUtc: _clock.UtcNow), cancellationToken);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await _unitOfWork.CommitTransactionAsync(cancellationToken);
        }
        catch
        {
            await _unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyBookingChangedAsync(
                booking.BookingCode,
                "CheckedOut",
                $"Khách {booking.GuestName} đã trả phòng sớm P.{room.RoomNumber}.",
                cancellationToken);
            await _realtimeNotifier.NotifyRoomRackChangedAsync(
                room.RoomNumber,
                room.Status.ToString(),
                cancellationToken);
        }

        if (_notificationService is not null && booking.GuestId.HasValue)
        {
            var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
            if (!string.IsNullOrWhiteSpace(guest?.Email))
            {
                await _notificationService.QueueCheckOutReceiptAsync(
                    guest.Email,
                    booking,
                    room.RoomNumber,
                    cancellationToken);
            }
        }
    }
}
