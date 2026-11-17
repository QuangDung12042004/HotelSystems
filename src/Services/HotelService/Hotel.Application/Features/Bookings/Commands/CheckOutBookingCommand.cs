using Hotel.Domain.Interfaces;
using MediatR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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
                ?? throw new Exception($"Booking with id {request.BookingId} not found.");
            var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new Exception($"Room with id {booking.RoomId} not found.");
            // goi ham tu dong kiem tra tinh hop le
            booking.CheckOutGuest();
            //thay doi trang thai phong
            room.CheckOut();
            _unitOfWork.Bookings.Update(booking);
            _unitOfWork.Rooms.Update(room);
            //  luu ca 2 bang trong 1 giao dich nguyen tu atomic
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

    }
}
