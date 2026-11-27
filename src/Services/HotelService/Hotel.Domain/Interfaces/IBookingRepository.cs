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
            CancellationToken cancellationToken = default);

        Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
            DateTime checkInDate,
            DateTime checkOutDate,
            CancellationToken cancellationToken = default);
    }
}
