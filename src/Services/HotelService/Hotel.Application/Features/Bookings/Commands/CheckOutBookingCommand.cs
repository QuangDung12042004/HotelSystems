using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CheckOutBookingCommand(Guid BookingId, decimal AdditionalPosCharges = 0) : IRequest;
    public class CheckOutBookingCommandHandller : IRequestHandler<CheckOutBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        public CheckOutBookingCommandHandller(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }
        public async Task Handle(CheckOutBookingCommand request, CancellationToken cancellationToken)
        {
            var booking = await _unitOfWork.Bookings.GetByIdAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");
            var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy phòng với mã {booking.RoomId}.");
            // Gọi hàm tự động kiểm tra tính hợp lệ và cộng phí POS bổ sung (nếu có)
            booking.CheckOutGuest(request.AdditionalPosCharges);
            // Thay đổi trạng thái phòng sang Dirty (chờ dọn phòng)
            room.CheckOut();
            _unitOfWork.Bookings.Update(booking);
            _unitOfWork.Rooms.Update(room);
            // Lưu cả 2 bảng trong 1 giao dịch nguyên tử (atomic)
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

    }
}
