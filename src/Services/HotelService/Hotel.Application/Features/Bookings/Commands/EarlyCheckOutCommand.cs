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

    public EarlyCheckOutCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
        _realtimeNotifier = realtimeNotifier;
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

        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
            ?? throw new DomainException("Không tìm thấy thông tin phòng.");

        string staff = string.IsNullOrWhiteSpace(request.RecordedBy) ? "System" : request.RecordedBy.Trim();

        booking.ShortenStay(request.ActualCheckOutDate, request.PenaltyAmount, staff);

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
