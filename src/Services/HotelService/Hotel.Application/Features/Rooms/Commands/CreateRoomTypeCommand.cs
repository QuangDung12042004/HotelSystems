using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

// 1. Dữ liệu đầu vào (Command) trả về Guid của Hạng phòng mới
public record CreateRoomTypeCommand(
    string Code,
    string Name,
    int MaxOccupancy,
    decimal DefaultPricePerNight) : IRequest<Guid>;

// 2. Bộ xử lý nghiệp vụ (Handler)
public class CreateRoomTypeCommandHandler : IRequestHandler<CreateRoomTypeCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;

    public CreateRoomTypeCommandHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Guid> Handle(CreateRoomTypeCommand request, CancellationToken cancellationToken)
    {
        // Khởi tạo Rich Domain Entity (Tự động kiểm tra hợp lệ trong Constructor của RoomType)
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