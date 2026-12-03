using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces;

public interface IRoomTypeRepository : IGenericRepository<RoomType>
{
    Task<bool> IsCodeExistsAsync(string code, CancellationToken cancellationToken = default);
}
