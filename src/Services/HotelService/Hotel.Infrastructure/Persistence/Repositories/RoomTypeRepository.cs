using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class RoomTypeRepository : GenericRepository<RoomType>, IRoomTypeRepository
{
    public RoomTypeRepository(HotelDbContext context) : base(context)
    {
    }

    public async Task<bool> IsCodeExistsAsync(
        string code,
        CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        return await _dbSet.AnyAsync(
            rt => rt.Code.ToUpper() == normalized,
            cancellationToken);
    }
}
