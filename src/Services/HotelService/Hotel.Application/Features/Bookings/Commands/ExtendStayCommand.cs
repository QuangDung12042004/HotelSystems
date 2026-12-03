using FluentValidation;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record ExtendStayCommand(
    Guid BookingId,
    DateTime NewCheckOutDate,
    string? PerformedBy = null) : IRequest;

public class ExtendStayCommandValidator : AbstractValidator<ExtendStayCommand>
{
    public ExtendStayCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.NewCheckOutDate)
            .NotEmpty().WithMessage("Vui lòng chọn ngày trả phòng mới.");
    }
}

internal sealed class ExtendStayCommandHandler : IRequestHandler<ExtendStayCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public ExtendStayCommandHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(ExtendStayCommand request, CancellationToken cancellationToken)
    {
        await _unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

            await _unitOfWork.Bookings.LockRoomsForBookingAsync([booking.RoomId], cancellationToken);

            var room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new DomainException("Không tìm thấy thông tin phòng.");

            DateTime normalizedNewCheckOut = DateTime.SpecifyKind(request.NewCheckOutDate.Date, DateTimeKind.Utc);
            if (normalizedNewCheckOut <= booking.CheckOutDate.Date)
            {
                throw new DomainException("Ngày trả phòng mới phải sau ngày trả phòng hiện tại ít nhất 1 đêm.");
            }

            bool hasOverlap = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
                booking.RoomId,
                booking.CheckOutDate,
                normalizedNewCheckOut,
                cancellationToken,
                excludeBookingId: booking.Id);

            if (hasOverlap)
            {
                throw new DomainException(
                    $"Phòng {room.RoomNumber} đã có khách khác đặt nối tiếp trong khoảng từ {booking.CheckOutDate:dd/MM/yyyy} đến {normalizedNewCheckOut:dd/MM/yyyy}. Vui lòng cân nhắc đổi phòng cho khách.");
            }

            booking.ExtendStay(normalizedNewCheckOut, request.PerformedBy ?? "System");

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await _unitOfWork.CommitTransactionAsync(cancellationToken);
        }
        catch
        {
            await _unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
    }
}
