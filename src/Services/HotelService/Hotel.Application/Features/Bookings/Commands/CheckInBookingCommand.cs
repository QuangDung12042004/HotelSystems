using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CheckInBookingCommand(Guid BookingId) : IRequest;
    public class CheckInBookingCommandHandler : IRequestHandler<CheckInBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        public CheckInBookingCommandHandler(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task Handle(CheckInBookingCommand request, CancellationToken cancellationToken)
        {
            var booking = await _unitOfWork.Bookings.GetByIdAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");
            var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy phòng với mã {booking.RoomId}.");
            // Gọi hàm tự động kiểm tra tính hợp lệ
            booking.CheckInGuest();
            room.Checkin();
            _unitOfWork.Bookings.Update(booking);
            _unitOfWork.Rooms.Update(room);
            // Lưu cả 2 bảng trong 1 giao dịch nguyên tử (atomic)
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
