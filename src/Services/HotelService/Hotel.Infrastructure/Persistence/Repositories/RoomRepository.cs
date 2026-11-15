using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories
{
    public class RoomRepository : GenericRepository<Room>, IRoomRepository
    {
        public RoomRepository(HotelDbContext context) : base(context)
        {
        }

        public async Task<bool> IsRoomNumberExistsAsync(string roomNumber, CancellationToken cancellationToken = default)
        {
            string normalizedNumber = roomNumber.Trim();
            return await _dbSet.AnyAsync(r => r.RoomNumber == normalizedNumber, cancellationToken);
        }

        public async Task<Room?> GetByRoomNumberAsync(string roomNumber, CancellationToken cancellationToken = default)
        {
            string normalizedNumber = roomNumber.Trim();
            return await _dbSet
                .Include(r => r.RoomType) // Kèm thông tin loại phòng nếu cần
                .FirstOrDefaultAsync(r => r.RoomNumber == normalizedNumber, cancellationToken);
        }
    }
}
