using Hotel.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Interfaces
{
    public interface IUserRepository
    {
        Task<AppUser?> GetByUserNameAsync(string userName, CancellationToken cancellationToken = default);
        Task<bool> IsUsernameExistsAsync(string userName, CancellationToken cancellationToken = default);
        Task AddAsync(AppUser user, CancellationToken cancellationToken = default);
    }
}
