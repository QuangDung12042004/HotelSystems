using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record CreateRoomCommand(
    string RoomNumber,
    int Floor,
    Guid RoomTypeId,
    decimal BasePricePerNight) : IRequest<Guid>;

public class CreateRoomCommandHandler : IRequestHandler<CreateRoomCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;

    public CreateRoomCommandHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Guid> Handle(CreateRoomCommand request, CancellationToken cancellationToken)
    {
        // Bước 1: Kiểm tra Hạng phòng có tồn tại trong DB hay không
        var roomType = await _unitOfWork.RoomTypes.GetByIdAsync(request.RoomTypeId, cancellationToken);
        if (roomType is null)
        {
            throw new DomainException("Hạng phòng được chọn không tồn tại hoặc đã bị xóa.");
        }

        // Bước 2: Kiểm tra trùng số phòng (dùng hàm LINQ AnyAsync đã viết ở Ngày 2)
        bool isRoomExists = await _unitOfWork.Rooms.IsRoomNumberExistsAsync(request.RoomNumber, cancellationToken);
        if (isRoomExists)
        {
            throw new DomainException($"Số phòng '{request.RoomNumber}' đã tồn tại trong khách sạn.");
        }

        // Bước 3: Khởi tạo Entity và lưu qua UnitOfWork
        var room = new Room(
            request.RoomTypeId,
            request.RoomNumber,
            request.Floor,
            request.BasePricePerNight);

        await _unitOfWork.Rooms.AddAsync(room, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return room.Id;
    }
}