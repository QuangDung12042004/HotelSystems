using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Enums;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Queries;

public record PublicRoomDto(
    Guid RoomId,
    string RoomNumber,
    int Floor,
    decimal BasePricePerNight,
    RoomStatus RoomStatus,
    string RoomStatusName,
    Guid RoomTypeId,
    string RoomTypeName,
    string RoomTypeCode,
    int MaxOccupancy,
    bool IsAvailableForDates);

public record GetPublicRoomsQuery(
    int? Floor = null,
    int? Status = null,
    DateTime? CheckIn = null,
    DateTime? CheckOut = null) : IRequest<IReadOnlyList<PublicRoomDto>>;

public class GetPublicRoomsQueryHandler
    : IRequestHandler<GetPublicRoomsQuery, IReadOnlyList<PublicRoomDto>>
{
    private readonly IRoomReadRepository _roomReadRepository;
    private readonly IUnitOfWork _unitOfWork;

    public GetPublicRoomsQueryHandler(
        IRoomReadRepository roomReadRepository,
        IUnitOfWork unitOfWork)
    {
        _roomReadRepository = roomReadRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<PublicRoomDto>> Handle(
        GetPublicRoomsQuery request,
        CancellationToken cancellationToken)
    {
        var rooms = await _roomReadRepository.GetRoomRackAsync(
            request.Floor,
            request.Status,
            cancellationToken);

        HashSet<Guid> bookedRoomIds = new();
        bool hasDateRange = request.CheckIn.HasValue
            && request.CheckOut.HasValue
            && request.CheckOut.Value.Date > request.CheckIn.Value.Date;

        if (hasDateRange)
        {
            bookedRoomIds = await _unitOfWork.Bookings.GetOverlappingRoomIdsAsync(
                request.CheckIn!.Value,
                request.CheckOut!.Value,
                cancellationToken);
        }

        return rooms
            .Select(r => new PublicRoomDto(
                r.RoomId,
                r.RoomNumber,
                r.Floor,
                r.BasePricePerNight,
                r.RoomStatus,
                r.RoomStatusName,
                r.RoomTypeId,
                r.RoomTypeName,
                r.RoomTypeCode,
                r.MaxOccupancy,
                IsAvailableForDates: r.RoomStatus != RoomStatus.Maintenance
                    && (hasDateRange ? !bookedRoomIds.Contains(r.RoomId) : r.RoomStatus == RoomStatus.Available)))
            .ToList()
            .AsReadOnly();
    }
}
