using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands
{
    public record UpdateRoomCommand(Guid RoomId, Guid RoomTypeId, int Floor, decimal BasePricePerNight) : IRequest;
    public class UpdateRoomCommandHandler : IRequestHandler<UpdateRoomCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICurrentUserService? _currentUser;
        private readonly IClock? _clock;

        public UpdateRoomCommandHandler(
            IUnitOfWork unitOfWork,
            ICurrentUserService? currentUser = null,
            IClock? clock = null)
        {
            _unitOfWork = unitOfWork;
            _currentUser = currentUser;
            _clock = clock;
        }

        public async Task Handle(UpdateRoomCommand request, CancellationToken cancellationToken)
        {
            var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy phòng {request.RoomId}.");
            var roomType = await _unitOfWork.RoomTypes.GetByIdAsync(request.RoomTypeId, cancellationToken);
            if (roomType is null)
                throw new DomainException("Hạng phòng được chọn không tồn tại.");

            decimal oldPrice = room.BasePricePerNight;
            room.UpdateDetails(request.RoomTypeId, request.Floor, request.BasePricePerNight);
            _unitOfWork.Rooms.Update(room);

            if (oldPrice != request.BasePricePerNight)
            {
                await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                    _currentUser?.UserName,
                    _currentUser?.Role,
                    "RoomPriceChanged",
                    "Room",
                    room.RoomNumber,
                    $"Đổi giá phòng P.{room.RoomNumber}: {oldPrice:N0}đ → {request.BasePricePerNight:N0}đ/đêm.",
                    occurredAtUtc: _clock?.UtcNow), cancellationToken);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
