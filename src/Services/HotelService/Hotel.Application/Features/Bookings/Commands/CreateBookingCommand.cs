using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CreateBookingCommand
        (
        Guid RoomId,
        string GuestName,
        string GuestPhone,
        DateTime CheckInDate,
        DateTime CheckOutDate
        ) : IRequest<Guid>;
    internal class CreateBookingCommandHandler : IRequestHandler<CreateBookingCommand, Guid>
    {
        private readonly IUnitOfWork _unitOfWork;
        public CreateBookingCommandHandler(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }
        public async Task<Guid> Handle(CreateBookingCommand request, CancellationToken cancellationToken)
        {
            var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken);
            if (room is null)
            {
                throw new Exception("Phòng được chọn không tồn tại.");
            }
            if (room.Status == RoomStatus.Maintenance)
            {
                throw new Exception($"Phòng {room.RoomNumber} đang trong quá trình bảo trì, không nhận đặt phòng.");
            }

            await _unitOfWork.BeginTransactionAsync(cancellationToken);
            try
            {
                // Bước 3: Kiểm tra trùng lịch đặt phòng (Overlapping)
                bool hasOverlap = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
                    request.RoomId,
                    request.CheckInDate,
                    request.CheckOutDate,
                    cancellationToken);

                if (hasOverlap)
                {
                    throw new DomainException(
                        $"Phòng {room.RoomNumber} đã có người đặt trong khoảng từ {request.CheckInDate:dd/MM/yyyy} đến {request.CheckOutDate:dd/MM/yyyy}.");
                }

                // Bước 4: Tạo Booking với giá chụp lại (Snapshot) từ BasePricePerNight của phòng hiện tại
                var booking = new Booking(
                    request.RoomId,
                    request.GuestName,
                    request.GuestPhone,
                    request.CheckInDate,
                    request.CheckOutDate,
                    room.BasePricePerNight);

                await _unitOfWork.Bookings.AddAsync(booking, cancellationToken);
                await _unitOfWork.CommitTransactionAsync(cancellationToken);

                return booking.Id;
            }
            catch
            {
                await _unitOfWork.RollbackTransactionAsync(cancellationToken);
                throw;
            }
        }
    }
}
