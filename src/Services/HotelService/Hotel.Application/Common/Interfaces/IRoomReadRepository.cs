using Hotel.Application.DTOs;

namespace Hotel.Application.Common.Interfaces
{
    public interface IRoomReadRepository
    {
        Task<IReadOnlyList<RoomRackDto>> GetRoomRackAsync(int? floor, int? status, CancellationToken cancellationToken = default);
    }
}
