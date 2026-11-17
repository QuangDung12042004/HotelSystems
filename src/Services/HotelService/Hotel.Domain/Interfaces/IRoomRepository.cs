using Hotel.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Interfaces
{
    public interface IRoomRepository : IGenericRepository<Room>
    {
        Task<bool> IsRoomNumberExistsAsync(string roomNumber, CancellationToken cancellationToken = default);
        Task<Room?> GetByRoomNumberAsync(string roomNumber, CancellationToken cancellationToken = default);
    }
}
