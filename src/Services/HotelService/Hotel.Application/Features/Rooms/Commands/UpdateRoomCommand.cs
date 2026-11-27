using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands
{
    public record UpdateRoomCommand(Guid RoomId, Guid RoomTypeId, int Floor, decimal BasePricePerNight) : IRequest;
    public class UpdateRoomCommandHandler : IRequestHandler<UpdateRoomCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        public UpdateRoomCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;
        public async Task Handle(UpdateRoomCommand request, CancellationToken cancellationToken)
        {
            var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy phòng {request.RoomId}.");
            var roomType = await _unitOfWork.RoomTypes.GetByIdAsync(request.RoomTypeId, cancellationToken);
            if (roomType is null)
                throw new DomainException("Hạng phòng được chọn không tồn tại.");
            room.UpdateDetails(request.RoomTypeId, request.Floor, request.BasePricePerNight);
            _unitOfWork.Rooms.Update(room);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
