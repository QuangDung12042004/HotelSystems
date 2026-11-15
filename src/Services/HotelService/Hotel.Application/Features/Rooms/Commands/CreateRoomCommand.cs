using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using MediatR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Application.Features.Rooms.Commands
{
    public record CreateRoomTypeCommand
        (
        string Code,
        string Name,
        int MaxOccupancy,
        decimal DefaultPricePerNight
        ) : IRequest<Guid>;
    public class CreateRoomCommand : IRequestHandler<CreateRoomTypeCommand, Guid>
    {
        public readonly IUnitOfWork _unitOfWork;
        public CreateRoomCommand(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }
        public async Task<Guid> Handle(CreateRoomTypeCommand request, CancellationToken cancellationToken)
        {
            var roomType = new RoomType(
                request.Code,
                request.Name,
                request.MaxOccupancy,
                request.DefaultPricePerNight
                );
            await _unitOfWork.RoomTypes.AddAsync(roomType, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return roomType.Id;
        }
    }
}
