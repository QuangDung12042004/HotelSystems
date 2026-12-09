namespace Hotel.Application.Common.Interfaces
{
    public interface IRealtimeNotifier
    {
        Task NotifyBookingChangedAsync(
            string bookingCode,
            string action,
            string message,
            CancellationToken ct = default);//dùng khi có đơn mới, duyệt đơn, hủy đơn, check-in/out)
        Task NotifyDepositSubmittedAsync(
            Guid bookingId,
            string bookingCode,
            decimal amount,
            CancellationToken ct = default);//báo lễ tân có khách vừa chuyển cọc VietQR chờ đối soát
        Task NotifyRoomRackChangedAsync(
            string roomNumber,
            string statusName,
            CancellationToken ct = default);//đổi trạng thái phòng: Occupied / Dirty / Available / Maintenance
        Task NotifyUserSessionRevokedAsync(
            Guid userId,
            string reason,
            CancellationToken ct = default);//đẩy đăng xuất tức thì khi khóa tài khoản / đổi vai trò / reset mật khẩu
    }
}
