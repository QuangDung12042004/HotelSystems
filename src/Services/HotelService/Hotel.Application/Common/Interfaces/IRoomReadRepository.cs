using Hotel.Application.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Application.Common.Interfaces
{
    public interface IRoomReadRepository
    {
        Task<IReadOnlyList<RoomRackDto>> GetRoomRackAsync(int? floor, int? status, CancellationToken cancellationToken = default);
    }
}
