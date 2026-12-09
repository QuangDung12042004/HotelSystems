using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CancelBookingCommand(Guid BookingId) : IRequest;

    public class CancelBookingCommandHandler : IRequestHandler<CancelBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IClock _clock;
        private readonly IBookingNotificationService? _notificationService;
        private readonly ICurrentUserService? _currentUser;

        public CancelBookingCommandHandler(
            IUnitOfWork unitOfWork,
            IClock clock,
            IBookingNotificationService? notificationService = null,
            ICurrentUserService? currentUser = null)
        {
            _unitOfWork = unitOfWork;
            _clock = clock;
            _notificationService = notificationService;
            _currentUser = currentUser;
        }

        public async Task Handle(CancelBookingCommand request, CancellationToken cancellationToken)
        {
            var booking = await _unitOfWork.Bookings.GetByIdAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng {request.BookingId}.");
            if (booking.Status == BookingStatus.CheckedIn)
                throw new DomainException("Khách đã nhận phòng, vui lòng làm thủ tục Check-out thay vì hủy đơn.");

            booking.CancelBooking(_clock.UtcNow);
            await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                _currentUser?.UserName,
                _currentUser?.Role,
                "BookingCancelled",
                "Booking",
                booking.BookingCode,
                $"Hủy đơn đặt phòng {booking.BookingCode} ({booking.GuestName}).",
                occurredAtUtc: _clock.UtcNow), cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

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
