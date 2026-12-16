using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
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
    private readonly IPricingService? _pricingService;

    public ExtendStayCommandHandler(
        IUnitOfWork unitOfWork,
        IPricingService? pricingService = null)
    {
        _unitOfWork = unitOfWork;
        _pricingService = pricingService;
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

            DateTime oldCheckOutDate = booking.CheckOutDate.Date;
            DateTime normalizedNewCheckOut = DateTime.SpecifyKind(request.NewCheckOutDate.Date, DateTimeKind.Utc);
            if (normalizedNewCheckOut <= oldCheckOutDate)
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

            string staff = string.IsNullOrWhiteSpace(request.PerformedBy) ? "System" : request.PerformedBy.Trim();
            booking.ExtendStay(normalizedNewCheckOut, staff);

            // Tính phụ thu cuối tuần (Thứ 6 / Thứ 7) cho các đêm gia hạn thêm
            if (_pricingService is not null)
            {
                var addedPricing = _pricingService.CalculateStayPricing(
                    booking.PricePerNight,
                    oldCheckOutDate,
                    normalizedNewCheckOut);
                if (addedPricing.WeekendSurchargeAmount > 0m)
                {
                    booking.AddFolioItem(new FolioItem(
                        booking.Id,
                        FolioItemType.RoomCharge,
                        $"Phụ thu cuối tuần gia hạn ({addedPricing.WeekendNights} đêm T6/T7 +{addedPricing.WeekendSurchargePercent:0}%)",
                        addedPricing.WeekendSurchargeAmount,
                        referenceCode: "WEEKEND",
                        createdBy: staff));
                }
            }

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
