using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record UpdateRoomTypeCommand(
    Guid RoomTypeId,
    string Name,
    int MaxOccupancy,
    decimal DefaultPricePerNight) : IRequest;

public class UpdateRoomTypeCommandHandler : IRequestHandler<UpdateRoomTypeCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public UpdateRoomTypeCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task Handle(UpdateRoomTypeCommand request, CancellationToken cancellationToken)
    {
        var roomType = await _unitOfWork.RoomTypes.GetByIdAsync(request.RoomTypeId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy hạng phòng {request.RoomTypeId}.");

        roomType.UpdateInfo(request.Name.Trim(), request.MaxOccupancy);
        roomType.UpdateDefaultPrice(request.DefaultPricePerNight);

        _unitOfWork.RoomTypes.Update(roomType);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}