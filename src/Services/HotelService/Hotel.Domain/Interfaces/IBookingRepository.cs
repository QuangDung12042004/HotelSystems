using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IBookingRepository : IGenericRepository<Booking>
    {
        // Kiểm tra xem phòng có bị trùng lịch đặt trong khoảng ngày CheckIn -> CheckOut hay không
        Task<bool> HasOverlappingBookingAsync(
            Guid roomId,
            DateTime checkInDate,
            DateTime checkOutDate,
            CancellationToken cancellationToken = default,
            Guid? excludeBookingId = null);

        Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
            DateTime checkInDate,
            DateTime checkOutDate,
            CancellationToken cancellationToken = default);

        Task<Booking?> GetWithFolioAsync(Guid id, CancellationToken cancellationToken = default);

        Task<Booking?> GetByCodeWithFolioAsync(string bookingCode, CancellationToken cancellationToken = default);

        /// <summary>
        /// Khóa bi quan cấp dòng trên bảng Rooms theo thứ tự RoomId tăng dần trong C#
        /// để chặn tuyệt đối Double-Booking và Deadlock AB-BA khi hoán đổi phòng chéo.
        /// </summary>
        Task LockRoomsForBookingAsync(
            IEnumerable<Guid> roomIds,
            CancellationToken cancellationToken = default);

        /// <summary>
        /// Lấy các đơn Pending/Confirmed quá hạn giữ phòng, chưa đặt cọc và chưa có giao dịch cọc chờ xác minh.
        /// </summary>
        Task<IReadOnlyList<Booking>> GetExpiredUnpaidBookingsAsync(
            DateTime nowUtc,
            CancellationToken cancellationToken = default);
    }
}
