using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IRoomRepository : IGenericRepository<Room>
    {
        Task<bool> IsRoomNumberExistsAsync(string roomNumber, CancellationToken cancellationToken = default);
    }
}
