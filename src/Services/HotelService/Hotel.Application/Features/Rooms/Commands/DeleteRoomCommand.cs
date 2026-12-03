using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record DeleteRoomCommand(Guid RoomId) : IRequest;

public class DeleteRoomCommandHandler : IRequestHandler<DeleteRoomCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;

    public DeleteRoomCommandHandler(IUnitOfWork unitOfWork, IClock clock)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task Handle(DeleteRoomCommand request, CancellationToken cancellationToken)
    {
        var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy phòng {request.RoomId}.");

        if (room.Status == RoomStatus.Occupied)
            throw new DomainException("Không thể xóa phòng đang có khách lưu trú.");

        bool hasActiveFutureBooking = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
            room.Id, _clock.HotelToday, DateTime.MaxValue.AddDays(-1), cancellationToken);
        if (hasActiveFutureBooking)
            throw new DomainException("Phòng đang có đơn đặt trước chưa hoàn tất, hãy hủy đơn trước khi xóa phòng.");

        _unitOfWork.Rooms.Remove(room); // SoftDelete
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}