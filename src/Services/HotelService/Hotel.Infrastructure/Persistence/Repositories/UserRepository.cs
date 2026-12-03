using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class UserRepository : GenericRepository<AppUser>, IUserRepository
{
    public UserRepository(HotelDbContext context) : base(context)
    {
    }

    public async Task<AppUser?> GetByUserNameAsync(string username, CancellationToken cancellationToken = default)
    {
        string normalized = username.Trim().ToLowerInvariant();
        return await _dbSet.FirstOrDefaultAsync(u => u.UserName == normalized, cancellationToken);
    }

    public async Task<bool> IsUsernameExistsAsync(string username, CancellationToken cancellationToken = default)
    {
        string normalized = username.Trim().ToLowerInvariant();
        return await _dbSet.AnyAsync(u => u.UserName == normalized, cancellationToken);
    }
}
