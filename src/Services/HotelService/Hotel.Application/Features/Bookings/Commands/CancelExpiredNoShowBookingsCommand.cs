using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

/// <summary>
/// Tự động chuyển sang NoShow đối với các đơn Pending/Confirmed đã quá hạn giữ phòng,
/// chưa thanh toán (PaidAmount == 0) và không có giao dịch cọc chờ xác minh (PendingDepositAmount == 0).
/// Lưu theo từng đơn để 1 lỗi tranh chấp RowVersion cục bộ không làm rollback cả đợt.
/// </summary>
public record CancelExpiredNoShowBookingsCommand() : IRequest<int>;

internal sealed class CancelExpiredNoShowBookingsCommandHandler : IRequestHandler<CancelExpiredNoShowBookingsCommand, int>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IBookingNotificationService? _notificationService;

    public CancelExpiredNoShowBookingsCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
    }

    public async Task<int> Handle(CancelExpiredNoShowBookingsCommand request, CancellationToken cancellationToken)
    {
        DateTime nowUtc = _clock.UtcNow;
        var expiredBookings = await _unitOfWork.Bookings.GetExpiredUnpaidBookingsAsync(nowUtc, cancellationToken);
        if (expiredBookings.Count == 0)
        {
            return 0;
        }

        int processedCount = 0;

        foreach (var booking in expiredBookings)
        {
            booking.CancelAsNoShow(nowUtc);
            if (booking.Status != BookingStatus.NoShow)
            {
                continue;
            }

            try
            {
                await _unitOfWork.SaveChangesAsync(cancellationToken);
                processedCount++;

                if (_notificationService is not null && !string.IsNullOrWhiteSpace(booking.Guest?.Email))
                {
                    await _notificationService.QueueBookingCancelledAsync(
                        booking.Guest.Email,
                        booking,
                        booking.HoldNote ?? "Quá hạn giữ phòng (No-show)",
                        cancellationToken);
                }
            }
            catch (ConcurrencyException)
            {
                // Đơn vừa được lễ tân xác nhận/check-in hoặc khách vừa báo cọc đồng thời -> bỏ qua an toàn, tiếp tục đơn khác
            }
        }

        return processedCount;
    }
}
