using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record CreateRoomTypeCommand(
    string Code,
    string Name,
    int MaxOccupancy,
    decimal DefaultPricePerNight) : IRequest<Guid>;

public class CreateRoomTypeCommandHandler : IRequestHandler<CreateRoomTypeCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;

    public CreateRoomTypeCommandHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Guid> Handle(CreateRoomTypeCommand request, CancellationToken cancellationToken)
    {
        if (await _unitOfWork.RoomTypes.IsCodeExistsAsync(request.Code, cancellationToken))
        {
            throw new DomainException($"Mã hạng phòng '{request.Code.Trim().ToUpperInvariant()}' đã tồn tại trong hệ thống.");
        }

        var roomType = new RoomType(
            request.Code,
            request.Name,
            request.MaxOccupancy,
            request.DefaultPricePerNight);

        await _unitOfWork.RoomTypes.AddAsync(roomType, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return roomType.Id;
    }
}
