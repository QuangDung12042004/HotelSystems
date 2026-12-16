using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record ChangeRoomCommand(
    Guid BookingId,
    Guid NewRoomId,
    string? Reason = null,
    bool ApplyPriceDifference = true,
    string? PerformedBy = null) : IRequest;

public class ChangeRoomCommandValidator : AbstractValidator<ChangeRoomCommand>
{
    public ChangeRoomCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.NewRoomId)
            .NotEmpty().WithMessage("Mã phòng mới không được để trống.");

        RuleFor(x => x.Reason)
            .MaximumLength(200).WithMessage("Lý do đổi phòng tối đa 200 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Reason));
    }
}

internal sealed class ChangeRoomCommandHandler : IRequestHandler<ChangeRoomCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IPricingService? _pricingService;

    public ChangeRoomCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IPricingService? pricingService = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _pricingService = pricingService;
    }

    public async Task Handle(ChangeRoomCommand request, CancellationToken cancellationToken)
    {
        await _unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
                ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

            if (booking.Status != BookingStatus.Confirmed && booking.Status != BookingStatus.CheckedIn)
            {
                throw new DomainException("Chỉ có thể đổi phòng cho đơn đang chờ nhận phòng hoặc đang lưu trú.");
            }

            if (booking.RoomId == request.NewRoomId)
            {
                throw new DomainException("Phòng mới phải khác phòng hiện tại.");
            }

            // Khóa cả 2 phòng theo thứ tự Id tăng dần cố định để loại bỏ Deadlock AB-BA khi hoán đổi chéo
            await _unitOfWork.Bookings.LockRoomsForBookingAsync([booking.RoomId, request.NewRoomId], cancellationToken);

            var oldRoom = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                ?? throw new DomainException("Không tìm thấy thông tin phòng hiện tại.");

            var newRoom = await _unitOfWork.Rooms.GetByIdAsync(request.NewRoomId, cancellationToken)
                ?? throw new DomainException("Phòng mới được chọn không tồn tại.");

            if (newRoom.Status == RoomStatus.Maintenance)
            {
                throw new DomainException($"Phòng {newRoom.RoomNumber} đang bảo trì, không thể chuyển khách sang.");
            }

            if (booking.Status == BookingStatus.CheckedIn && newRoom.Status != RoomStatus.Available)
            {
                throw new DomainException($"Phòng {newRoom.RoomNumber} hiện không ở trạng thái Trống (Sẵn sàng) để nhận khách.");
            }

            // Kiểm tra sức chứa tối đa của hạng phòng mới
            var newRoomType = await _unitOfWork.RoomTypes.GetByIdAsync(newRoom.RoomTypeId, cancellationToken);
            int totalGuests = booking.Adults + booking.Children;
            if (newRoomType is not null && newRoomType.MaxOccupancy > 0 && totalGuests > newRoomType.MaxOccupancy)
            {
                throw new DomainException(
                    $"Tổng số khách ({totalGuests}) vượt quá sức chứa tối đa ({newRoomType.MaxOccupancy} khách) của hạng phòng {newRoomType.Name}.");
            }

            DateTime vnToday = _clock.HotelToday;
            DateTime overlapStart = booking.Status == BookingStatus.CheckedIn && vnToday > booking.CheckInDate.Date
                ? DateTime.SpecifyKind(vnToday, DateTimeKind.Utc)
                : booking.CheckInDate;

            if (overlapStart < booking.CheckOutDate)
            {
                bool hasOverlap = await _unitOfWork.Bookings.HasOverlappingBookingAsync(
                    newRoom.Id,
                    overlapStart,
                    booking.CheckOutDate,
                    cancellationToken,
                    excludeBookingId: booking.Id);

                if (hasOverlap)
                {
                    throw new DomainException(
                        $"Phòng {newRoom.RoomNumber} đã có lịch đặt khác trùng trong khoảng thời gian lưu trú.");
                }
            }

            if (booking.Status == BookingStatus.CheckedIn)
            {
                oldRoom.CheckOut();
                newRoom.CheckIn();
            }

            decimal oldPrice = booking.PricePerNight;
            bool hadWeekendSurcharge = booking.FolioItems.Any(f =>
                !f.IsDeleted &&
                string.Equals(f.ReferenceCode, "WEEKEND", StringComparison.OrdinalIgnoreCase));
            string staff = string.IsNullOrWhiteSpace(request.PerformedBy) ? "System" : request.PerformedBy.Trim();

            booking.ChangeRoom(
                newRoom.Id,
                oldRoom.RoomNumber,
                newRoom.RoomNumber,
                newRoom.BasePricePerNight,
                overlapStart,
                request.ApplyPriceDifference,
                staff,
                request.Reason);

            // Điều chỉnh chênh lệch phụ thu cuối tuần trên các đêm T6/T7 còn lại khi đổi hạng phòng có tính chênh lệch giá
            if (_pricingService is not null &&
                hadWeekendSurcharge &&
                request.ApplyPriceDifference &&
                overlapStart.Date < booking.CheckOutDate.Date &&
                newRoom.BasePricePerNight != oldPrice)
            {
                var oldWeekend = _pricingService.CalculateStayPricing(oldPrice, overlapStart, booking.CheckOutDate);
                var newWeekend = _pricingService.CalculateStayPricing(newRoom.BasePricePerNight, overlapStart, booking.CheckOutDate);
                decimal weekendDiff = newWeekend.WeekendSurchargeAmount - oldWeekend.WeekendSurchargeAmount;
                if (weekendDiff < 0m)
                {
                    weekendDiff = -Math.Min(Math.Abs(weekendDiff), booking.TotalAmount);
                }

                if (weekendDiff != 0m)
                {
                    booking.AddFolioItem(new FolioItem(
                        booking.Id,
                        FolioItemType.Adjustment,
                        $"Điều chỉnh phụ thu cuối tuần đổi phòng P.{oldRoom.RoomNumber} → P.{newRoom.RoomNumber} ({newWeekend.WeekendNights} đêm T6/T7)",
                        weekendDiff,
                        referenceCode: "WEEKEND-ADJ",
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
