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

    private IQueryable<Booking> QueryActiveOverlappingBookings(
        DateTime checkInDate,
        DateTime checkOutDate)
    {
        DateTime normalizedIn = checkInDate.Date;
        DateTime normalizedOut = checkOutDate.Date;

        return _dbSet.Where(b =>
            b.Status != BookingStatus.Cancelled
            && b.Status != BookingStatus.CheckedOut
            && b.Status != BookingStatus.NoShow
            && b.CheckInDate < normalizedOut
            && normalizedIn < b.CheckOutDate);
    }

    public async Task<bool> HasOverlappingBookingAsync(
        Guid roomId,
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default,
        Guid? excludeBookingId = null)
    {
        return await QueryActiveOverlappingBookings(checkInDate, checkOutDate)
            .AnyAsync(
                b => b.RoomId == roomId
                     && (!excludeBookingId.HasValue || b.Id != excludeBookingId.Value),
                cancellationToken);
    }

    public async Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        var ids = await QueryActiveOverlappingBookings(checkInDate, checkOutDate)
            .AsNoTracking()
            .Select(b => b.RoomId)
            .Distinct()
            .ToListAsync(cancellationToken);

        return ids.ToHashSet();
    }

    public async Task<Booking?> GetWithFolioAsync(Guid id, CancellationToken cancellationToken = default)
    {
        // IgnoreQueryFilters trên Room/RoomType nhưng vẫn lọc tường minh !IsDeleted trên Booking, FolioItems, Payments
        // để xóa mềm phòng không làm trả 404 khi xem sổ cái hóa đơn lịch sử
        return await _dbSet
            .IgnoreQueryFilters()
            .Where(b => !b.IsDeleted && b.Id == id)
            .Include(b => b.FolioItems.Where(f => !f.IsDeleted))
            .Include(b => b.Payments.Where(p => !p.IsDeleted))
            .Include(b => b.Room)
                .ThenInclude(r => r!.RoomType)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<Booking?> GetByCodeWithFolioAsync(string bookingCode, CancellationToken cancellationToken = default)
    {
        string normalized = bookingCode.Trim().ToUpperInvariant();
        return await _dbSet
            .IgnoreQueryFilters()
            .Where(b => !b.IsDeleted && b.BookingCode == normalized)
            .Include(b => b.FolioItems.Where(f => !f.IsDeleted))
            .Include(b => b.Payments.Where(p => !p.IsDeleted))
            .Include(b => b.Room)
                .ThenInclude(r => r!.RoomType)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task LockRoomsForBookingAsync(
        IEnumerable<Guid> roomIds,
        CancellationToken cancellationToken = default)
    {
        // Sắp xếp tăng dần ở C# và xin UPDLOCK/HOLDLOCK từng dòng trong cùng Transaction
        // để chống hoàn toàn deadlock AB-BA khi 2 luồng hoán đổi Phòng A <-> Phòng B đồng thời.
        var sortedRoomIds = roomIds
            .Where(id => id != Guid.Empty)
            .Distinct()
            .OrderBy(id => id)
            .ToList();

        foreach (Guid roomId in sortedRoomIds)
        {
            await _context.Database
                .SqlQueryRaw<Guid>(
                    "SELECT Id AS [Value] FROM dbo.Rooms WITH (UPDLOCK, HOLDLOCK) WHERE Id = {0}",
                    roomId)
                .ToListAsync(cancellationToken);
        }
    }

    public async Task<IReadOnlyList<Booking>> GetExpiredUnpaidBookingsAsync(
        DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        // Lọc trực tiếp ở SQL để bảo vệ tuyệt đối các đơn đã cọc (PaidAmount > 0) hoặc đã khai báo cọc chờ xác minh
        return await _dbSet
            .Include(b => b.Guest)
            .Include(b => b.Payments.Where(p => !p.IsDeleted))
            .Where(b =>
                (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Pending)
                && b.CheckInDeadlineUtc <= nowUtc
                && b.PaidAmount <= 0m
                && !b.Payments.Any(p => !p.IsDeleted && p.Status == PaymentStatus.PendingVerification))
            .ToListAsync(cancellationToken);
    }
}
