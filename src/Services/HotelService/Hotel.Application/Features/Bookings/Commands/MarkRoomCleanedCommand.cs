using Hotel.Domain.Interfaces;
using MediatR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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
                ?? throw new Exception($"Room with id {request.RoomId} not found.");
            room.MarkAsClean();
            _unitOfWork.Rooms.Update(room);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
