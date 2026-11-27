using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Queries;

public record RoomTypeDto(
    Guid Id,
    string Code,
    string Name,
    int MaxOccupancy,
    decimal DefaultPricePerNight);

public record GetRoomTypesQuery : IRequest<IReadOnlyList<RoomTypeDto>>;

public class GetRoomTypesQueryHandler : IRequestHandler<GetRoomTypesQuery, IReadOnlyList<RoomTypeDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetRoomTypesQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<RoomTypeDto>> Handle(
        GetRoomTypesQuery request,
        CancellationToken cancellationToken)
    {
        var types = await _unitOfWork.RoomTypes.GetAllAsync(cancellationToken);
        return types
            .OrderBy(t => t.Code)
            .Select(t => new RoomTypeDto(
                t.Id,
                t.Code,
                t.Name,
                t.MaxOccupancy,
                t.DefaultPricePerNight))
            .ToList()
            .AsReadOnly();
    }
}
