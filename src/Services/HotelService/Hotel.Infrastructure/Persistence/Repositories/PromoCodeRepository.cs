using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class PromoCodeRepository : GenericRepository<PromoCode>, IPromoCodeRepository
{
    public PromoCodeRepository(HotelDbContext context) : base(context)
    {
    }

    public async Task<PromoCode?> GetByCodeAsync(string code, CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        return await _dbSet.FirstOrDefaultAsync(p => p.Code == normalized, cancellationToken);
    }

    public async Task<bool> IsCodeExistsAsync(string code, CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        return await _dbSet.AnyAsync(p => p.Code == normalized, cancellationToken);
    }
}
