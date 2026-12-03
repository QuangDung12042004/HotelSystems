using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record ToggleRoomMaintenanceCommand(Guid RoomId, bool EnableMaintenance) : IRequest;

public class ToggleRoomMaintenanceCommandHandler : IRequestHandler<ToggleRoomMaintenanceCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;

    public ToggleRoomMaintenanceCommandHandler(IUnitOfWork unitOfWork, IClock clock)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task Handle(ToggleRoomMaintenanceCommand request, CancellationToken cancellationToken)
    {
        var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy phòng {request.RoomId}.");

        if (request.EnableMaintenance)
        {
            if (room.Status == RoomStatus.Maintenance) return;

            bool hasActiveBooking = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
                room.Id,
                DateTime.SpecifyKind(_clock.HotelToday, DateTimeKind.Utc),
                DateTime.MaxValue.AddDays(-1),
                cancellationToken);
            if (hasActiveBooking)
            {
                throw new DomainException($"Phòng {room.RoomNumber} đang có đơn đặt trước chưa hoàn tất, hãy đổi phòng hoặc hủy đơn trước khi đưa vào bảo trì.");
            }

            room.PutUnderMaintenance();
        }
        else
        {
            room.FinishMaintenance();
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
