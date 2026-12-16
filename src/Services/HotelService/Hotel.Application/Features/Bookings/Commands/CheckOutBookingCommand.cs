using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CheckOutBookingCommand(
        Guid BookingId,
        decimal AdditionalPosCharges = 0,
        PaymentMethod? PaymentMethod = null,
        string? RecordedBy = null,
        string? TransactionRef = null,
        bool AllowUnpaidCheckOut = false,
        string? RecordedByRole = null) : IRequest;

    public class CheckOutBookingCommandValidator : AbstractValidator<CheckOutBookingCommand>
    {
        public CheckOutBookingCommandValidator()
        {
            RuleFor(x => x.BookingId)
                .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

            RuleFor(x => x.AdditionalPosCharges)
                .GreaterThanOrEqualTo(0).WithMessage("Các khoản phí bổ sung không được nhỏ hơn 0.");

            RuleFor(x => x.TransactionRef)
                .MaximumLength(100).WithMessage("Mã tham chiếu giao dịch tối đa 100 ký tự.")
                .When(x => !string.IsNullOrWhiteSpace(x.TransactionRef));
        }
    }

    public class CheckOutBookingCommandHandler : IRequestHandler<CheckOutBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IClock _clock;
        private readonly IBookingNotificationService? _notificationService;
        private readonly IRealtimeNotifier? _realtimeNotifier;

        public CheckOutBookingCommandHandler(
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

        public async Task Handle(CheckOutBookingCommand request, CancellationToken cancellationToken)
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

            if (request.AdditionalPosCharges < 0)
            {
                throw new DomainException("Các khoản phí bổ sung không được nhỏ hơn 0.");
            }

            Booking booking;
            Room room;

            await _unitOfWork.BeginTransactionAsync(cancellationToken);
            try
            {
                booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
                    ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

                await _unitOfWork.Bookings.LockRoomsForBookingAsync([booking.RoomId], cancellationToken);

                room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                    ?? throw new DomainException($"Không tìm thấy phòng với mã {booking.RoomId}.");

                // Kiểm tra điều kiện tiên quyết trước khi thay đổi trạng thái (strong exception safety)
                if (booking.Status != BookingStatus.CheckedIn)
                {
                    throw new DomainException("Chỉ có thể làm thủ tục Check-out cho đơn đặt phòng đang ở trạng thái Checked-In.");
                }

                if (!request.AllowUnpaidCheckOut)
                {
                    if (booking.PendingDepositAmount > 0m)
                    {
                        throw new DomainException(
                            $"Đơn đặt phòng đang có giao dịch đặt cọc chờ xác minh ({booking.PendingDepositAmount:N0}đ). Vui lòng xác nhận hoặc từ chối giao dịch trước khi trả phòng.");
                    }

                    decimal projectedBalance = booking.BalanceDue + request.AdditionalPosCharges;
                    if (!request.PaymentMethod.HasValue && projectedBalance > 0m)
                    {
                        throw new DomainException(
                            $"Khách vẫn còn dư nợ chưa thanh toán ({projectedBalance:N0}đ). Vui lòng tất toán hoặc chọn phương thức thanh toán trước khi trả phòng.");
                    }

                    if (!request.PaymentMethod.HasValue && projectedBalance < 0m)
                    {
                        throw new DomainException(
                            $"Khách đang thanh toán dư ({Math.Abs(projectedBalance):N0}đ). Vui lòng hoàn tiền thừa trước khi trả phòng.");
                    }
                }

                if (request.AdditionalPosCharges > 0)
                {
                    var extraItem = new FolioItem(
                        booking.Id,
                        FolioItemType.PosCharge,
                        "Phụ thu tại quầy / Minibar khi Check-out",
                        request.AdditionalPosCharges,
                        createdBy: staff);

                    booking.AddFolioItem(extraItem);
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
                            note: "Thanh toán tất toán khi Check-out",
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
                            note: "Hoàn trả phần tiền cọc dư khi Check-out",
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
                        $"Cho phép Check-out công nợ đơn {booking.BookingCode} với số dư còn lại {booking.BalanceDue:N0}đ.",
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
                    $"Khách {booking.GuestName} đã trả phòng P.{room.RoomNumber}.",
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
}
