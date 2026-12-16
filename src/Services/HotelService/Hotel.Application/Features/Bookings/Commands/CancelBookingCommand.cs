using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CancelBookingCommand(
        Guid BookingId,
        bool AllowCancelWithPaidDeposit = false,
        string? ActorName = null,
        string? ActorRole = null) : IRequest;

    public class CancelBookingCommandHandler : IRequestHandler<CancelBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IClock _clock;
        private readonly IBookingNotificationService? _notificationService;
        private readonly ICurrentUserService? _currentUser;
        private readonly IRealtimeNotifier? _realtimeNotifier;

        public CancelBookingCommandHandler(
            IUnitOfWork unitOfWork,
            IClock clock,
            IBookingNotificationService? notificationService = null,
            ICurrentUserService? currentUser = null,
            IRealtimeNotifier? realtimeNotifier = null)
        {
            _unitOfWork = unitOfWork;
            _clock = clock;
            _notificationService = notificationService;
            _currentUser = currentUser;
            _realtimeNotifier = realtimeNotifier;
        }

        public async Task Handle(CancelBookingCommand request, CancellationToken cancellationToken)
        {
            string actorName = string.IsNullOrWhiteSpace(request.ActorName)
                ? (_currentUser?.UserName ?? "System")
                : request.ActorName.Trim();
            string actorRole = string.IsNullOrWhiteSpace(request.ActorRole)
                ? (_currentUser?.Role ?? "System")
                : request.ActorRole.Trim();

            Booking booking;

            await _unitOfWork.BeginTransactionAsync(cancellationToken);
            try
            {
                booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
                    ?? throw new DomainException($"Không tìm thấy đơn đặt phòng {request.BookingId}.");

                if (booking.Status == BookingStatus.CheckedIn)
                    throw new DomainException("Khách đã nhận phòng, vui lòng làm thủ tục Check-out thay vì hủy đơn.");

                if (booking.PaidAmount > 0m)
                {
                    if (!request.AllowCancelWithPaidDeposit)
                    {
                        throw new DomainException(
                            $"Đơn đặt phòng {booking.BookingCode} đã ghi nhận thanh toán/đặt cọc ({booking.PaidAmount:N0}đ). Vui lòng hoàn tiền (Refund) trước khi hủy hoặc để Quản lý/Admin xác nhận hủy giữ cọc.");
                    }

                    bool isPrivileged = string.Equals(actorRole, "Admin", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(actorRole, "Manager", StringComparison.OrdinalIgnoreCase);
                    if (!isPrivileged)
                    {
                        throw new UnauthorizedAccessException(
                            "Chỉ Quản lý hoặc Admin mới được phép hủy đơn đang có khoản đặt cọc đã xác minh.");
                    }
                }

                // Tự động từ chối các khai báo cọc chưa xác minh (PendingVerification) để tránh mồ côi tiền chờ đối soát
                var pendingPayments = booking.Payments
                    .Where(p => !p.IsDeleted && p.Status == PaymentStatus.PendingVerification)
                    .ToList();
                foreach (var pending in pendingPayments)
                {
                    booking.RejectPayment(
                        pending.Id,
                        actorName,
                        "Tự động từ chối do hủy đơn đặt phòng",
                        _clock.UtcNow);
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

                string auditAction = booking.PaidAmount > 0m
                    ? "BookingCancelledWithDepositRetained"
                    : "BookingCancelled";
                string auditSummary = booking.PaidAmount > 0m
                    ? $"Hủy đơn đặt phòng {booking.BookingCode} ({booking.GuestName}) và giữ cọc {booking.PaidAmount:N0}đ."
                    : $"Hủy đơn đặt phòng {booking.BookingCode} ({booking.GuestName}).";

                await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                    actorName,
                    actorRole,
                    auditAction,
                    "Booking",
                    booking.BookingCode,
                    auditSummary,
                    occurredAtUtc: _clock.UtcNow), cancellationToken);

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
                    "Cancelled",
                    $"Đơn đặt phòng {booking.BookingCode} ({booking.GuestName}) đã được hủy.",
                    cancellationToken);
            }

            if (_notificationService is not null && booking.GuestId.HasValue)
            {
                var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
                if (!string.IsNullOrWhiteSpace(guest?.Email))
                {
                    await _notificationService.QueueBookingCancelledAsync(
                        guest.Email,
                        booking,
                        "Đơn được hủy bởi bộ phận lễ tân theo yêu cầu",
                        cancellationToken);
                }
            }
        }
    }
}
