using Hotel.API.Hubs;
using Hotel.Application.Common.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace Hotel.API.Services
{
    public class SignalRRealtimeNotifier : IRealtimeNotifier
    {
        private readonly IHubContext<HotelHubs> _hubContext;
        private readonly ILogger<SignalRRealtimeNotifier> _logger;

        public SignalRRealtimeNotifier(
            IHubContext<HotelHubs> hubContext,
            ILogger<SignalRRealtimeNotifier> logger)
        {
            _hubContext = hubContext;
            _logger = logger;
        }

        public Task NotifyBookingChangedAsync(
            string bookingCode,
            string action,
            string message,
            CancellationToken ct = default)
        {
            return SendSafeAsync(
                "BookingChanged",
                new { bookingCode, action, message },
                ct);
        }

        public Task NotifyDepositSubmittedAsync(
            Guid bookingId,
            string bookingCode,
            decimal amount,
            CancellationToken ct = default)
        {
            return SendSafeAsync(
                "DepositSubmitted",
                new { bookingId, bookingCode, amount },
                ct);
        }

        public Task NotifyRoomRackChangedAsync(
            string roomNumber,
            string statusName,
            CancellationToken ct = default)
        {
            return SendSafeAsync(
                "RoomRackChanged",
                new { roomNumber, statusName },
                ct);
        }

        public async Task NotifyUserSessionRevokedAsync(
            Guid userId,
            string reason,
            CancellationToken ct = default)
        {
            try
            {
                await _hubContext.Clients
                    .Group(HotelHubs.UserGroup(userId))
                    .SendAsync("SessionRevoked", new { userId, reason }, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "Gửi thông báo SignalR 'SessionRevoked' cho user {UserId} thất bại.",
                    userId);
            }
        }

        private async Task SendSafeAsync(
            string eventName,
            object payload,
            CancellationToken ct = default)
        {
            try
            {
                await _hubContext.Clients
                    .Group(HotelHubs.StaffGroup)
                    .SendAsync(eventName, payload, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "Gửi thông báo SignalR '{EventName}' thất bại. Giao dịch chính vẫn tiếp tục bình thường.",
                    eventName);
            }
        }
    }
}
