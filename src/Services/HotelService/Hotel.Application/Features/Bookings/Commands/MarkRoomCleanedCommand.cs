using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record MarkRoomCleanedCommand(Guid RoomId) : IRequest;
    public class MarkRoomCleanedCommandHandler : IRequestHandler<MarkRoomCleanedCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        public MarkRoomCleanedCommandHandler(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }
        public async Task Handle(MarkRoomCleanedCommand request, CancellationToken cancellationToken)
        {
            var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy phòng với mã {request.RoomId}.");
            room.MarkAsClean();
            _unitOfWork.Rooms.Update(room);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
