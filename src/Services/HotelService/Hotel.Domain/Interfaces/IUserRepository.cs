using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IUserRepository : IGenericRepository<AppUser>
    {
        Task<AppUser?> GetByUserNameAsync(string userName, CancellationToken cancellationToken = default);
        Task<bool> IsUsernameExistsAsync(string userName, CancellationToken cancellationToken = default);
    }
}
