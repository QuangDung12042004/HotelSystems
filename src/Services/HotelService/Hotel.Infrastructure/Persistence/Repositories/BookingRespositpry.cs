using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class BookingRepository : GenericRepository<Booking>, IBookingRepository
{
    public BookingRepository(HotelDbContext context) : base(context)
    {
    }

    public async Task<bool> HasOverlappingBookingAsync(
        Guid roomId,
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        // Phòng trống khi KHÔNG có booking nào bị trùng lịch
        return await _dbSet.AnyAsync(
            b => b.RoomId == roomId
                 && b.Status != BookingStatus.Cancelled
                 && b.Status != BookingStatus.CheckedOut
                 && b.CheckInDate < checkOutDate
                 && checkInDate < b.CheckOutDate,
            cancellationToken);
    }

    public async Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        var ids = await _dbSet
            .AsNoTracking()
            .Where(b => b.Status != BookingStatus.Cancelled
                     && b.Status != BookingStatus.CheckedOut
                     && b.CheckInDate < checkOutDate
                     && checkInDate < b.CheckOutDate)
            .Select(b => b.RoomId)
            .Distinct()
            .ToListAsync(cancellationToken);

        return ids.ToHashSet();
    }
}
