using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using MediatR;

namespace Hotel.Application.Features.Rooms.Queries;

public record GetRoomRackQuery(int? Floor = null, int? Status = null) : IRequest<IReadOnlyList<RoomRackDto>>;

public class GetRoomRackQueryHandler : IRequestHandler<GetRoomRackQuery, IReadOnlyList<RoomRackDto>>
{
    private readonly IRoomReadRepository _roomReadRepository;

    public GetRoomRackQueryHandler(IRoomReadRepository roomReadRepository)
    {
        _roomReadRepository = roomReadRepository;
    }

    public async Task<IReadOnlyList<RoomRackDto>> Handle(GetRoomRackQuery request, CancellationToken cancellationToken)
    {
        return await _roomReadRepository.GetRoomRackAsync(
            request.Floor,
            request.Status,
            cancellationToken);
    }
}