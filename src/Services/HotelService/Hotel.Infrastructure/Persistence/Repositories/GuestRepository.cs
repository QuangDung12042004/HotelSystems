using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories
{
    public class GuestRepository : GenericRepository<Guest>, IGuestRepository
    {
        public GuestRepository(HotelDbContext context) : base(context)
        {
        }

        public async Task<Guest?> GetByPhoneAsync(string phone, CancellationToken cancellationToken = default)
        {
            string normalized = Guest.NormalizePhone(phone);
            return await _dbSet.FirstOrDefaultAsync(g => g.Phone == normalized, cancellationToken);
        }

        public async Task<Guest?> GetByIdentityNumberAsync(string identityNumber, CancellationToken cancellationToken = default)
        {
            string normalized = identityNumber.Trim().ToUpperInvariant();
            return await _dbSet.FirstOrDefaultAsync(g => g.IdentityNumber == normalized, cancellationToken);
        }

        public async Task<IReadOnlyList<Guest>> SearchAsync(string? keyword, CancellationToken cancellationToken = default)
        {
            IQueryable<Guest> query = _dbSet.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(keyword))
            {
                string kw = keyword.Trim().ToLowerInvariant();
                query = query.Where(g =>
                    g.FullName.ToLower().Contains(kw) ||
                    g.Phone.ToLower().Contains(kw) ||
                    (g.Email != null && g.Email.ToLower().Contains(kw)) ||
                    (g.IdentityNumber != null && g.IdentityNumber.ToLower().Contains(kw)));
            }

            return await query
                .OrderByDescending(g => g.IsVip)
                .ThenByDescending(g => g.CreatedAt)
                .ToListAsync(cancellationToken);
        }

        public async Task<Guest?> GetWithBookingsAsync(Guid id, CancellationToken cancellationToken = default)
        {
            // IgnoreQueryFilters trên toàn truy vấn nhưng lọc tường minh !g.IsDeleted và !b.IsDeleted
            // để không bị INNER JOIN loại mất lịch sử đặt phòng của các phòng đã xóa mềm
            return await _dbSet
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(g => !g.IsDeleted && g.Id == id)
                .Include(g => g.Bookings.Where(b => !b.IsDeleted))
                    .ThenInclude(b => b.Room)
                        .ThenInclude(r => r!.RoomType)
                .Include(g => g.Bookings.Where(b => !b.IsDeleted))
                    .ThenInclude(b => b.Payments.Where(p => !p.IsDeleted))
                .FirstOrDefaultAsync(cancellationToken);
        }
    }
}
