using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record ToggleRoomMaintenanceCommand(Guid RoomId, bool EnableMaintenance) : IRequest;

public class ToggleRoomMaintenanceCommandHandler : IRequestHandler<ToggleRoomMaintenanceCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public ToggleRoomMaintenanceCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task Handle(ToggleRoomMaintenanceCommand request, CancellationToken cancellationToken)
    {
        var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy phòng {request.RoomId}.");

        if (request.EnableMaintenance)
        {
            if (room.Status == RoomStatus.Maintenance) return;
            room.PutUnderMaintenance();
        }
        else
        {
            room.FinishMaintenance();
        }

        _unitOfWork.Rooms.Update(room);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}