using Hotel.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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
    }
}
