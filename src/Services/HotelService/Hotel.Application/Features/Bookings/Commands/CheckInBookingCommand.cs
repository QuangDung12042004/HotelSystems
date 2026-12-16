using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands
{
    public record CheckInBookingCommand(
        Guid BookingId,
        IdentityType? IdentityType = null,
        string? IdentityNumber = null,
        string? Nationality = null,
        DateTime? DateOfBirth = null,
        bool AllowEarlyCheckIn = false,
        bool AllowLateCheckInOverride = false) : IRequest;

    public class CheckInBookingCommandValidator : AbstractValidator<CheckInBookingCommand>
    {
        public CheckInBookingCommandValidator()
        {
            RuleFor(x => x.BookingId)
                .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

            RuleFor(x => x.IdentityNumber)
                .MaximumLength(50).WithMessage("Số giấy tờ tùy thân tối đa 50 ký tự.")
                .When(x => !string.IsNullOrWhiteSpace(x.IdentityNumber));
        }
    }

    public class CheckInBookingCommandHandler : IRequestHandler<CheckInBookingCommand>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IClock _clock;
        private readonly IRealtimeNotifier? _realtimeNotifier;

        public CheckInBookingCommandHandler(
            IUnitOfWork unitOfWork,
            IClock clock,
            IRealtimeNotifier? realtimeNotifier = null)
        {
            _unitOfWork = unitOfWork;
            _clock = clock;
            _realtimeNotifier = realtimeNotifier;
        }

        public async Task Handle(CheckInBookingCommand request, CancellationToken cancellationToken)
        {
            Booking booking;
            Room room;

            await _unitOfWork.BeginTransactionAsync(cancellationToken);
            try
            {
                booking = await _unitOfWork.Bookings.GetByIdAsync(request.BookingId, cancellationToken)
                    ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

                await _unitOfWork.Bookings.LockRoomsForBookingAsync([booking.RoomId], cancellationToken);

                room = await _unitOfWork.Rooms.GetByIdAsync(booking.RoomId, cancellationToken)
                    ?? throw new DomainException($"Không tìm thấy phòng với mã {booking.RoomId}.");

                Guest? guest = null;
                bool isNewGuest = false;

                if (booking.GuestId.HasValue)
                {
                    guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
                }

                if (guest is null)
                {
                    guest = await _unitOfWork.Guests.GetByPhoneAsync(booking.GuestPhone, cancellationToken);
                    if (guest is null)
                    {
                        guest = new Guest(booking.GuestName, booking.GuestPhone);
                        await _unitOfWork.Guests.AddAsync(guest, cancellationToken);
                        isNewGuest = true;
                    }
                    booking.AssignGuest(guest.Id);
                }

                bool hasIdentityInput = request.IdentityType.HasValue || !string.IsNullOrWhiteSpace(request.IdentityNumber);
                if (hasIdentityInput)
                {
                    var docType = request.IdentityType ?? IdentityType.Cccd;
                    string rawDocNumber = request.IdentityNumber ?? string.Empty;

                    if (!string.IsNullOrWhiteSpace(rawDocNumber))
                    {
                        var existingByDoc = await _unitOfWork.Guests.GetByIdentityNumberAsync(rawDocNumber, cancellationToken);
                        if (existingByDoc is not null && existingByDoc.Id != guest.Id)
                        {
                            throw new DomainException(
                                $"Số giấy tờ '{rawDocNumber.Trim().ToUpperInvariant()}' đã được đăng ký cho khách hàng khác ({existingByDoc.FullName}).");
                        }
                    }

                    guest.UpdateIdentity(docType, rawDocNumber, request.Nationality, request.DateOfBirth);
                    if (!isNewGuest)
                    {
                        _unitOfWork.Guests.Update(guest);
                    }
                }

                // Kiểm tra ngày nhận phòng + hỗ trợ Late Arrival trước 12:00 trưa ngày Check-out
                booking.CheckInGuest(
                    _clock.HotelLocalNow,
                    request.AllowEarlyCheckIn,
                    request.AllowLateCheckInOverride,
                    _clock.UtcNow);
                room.CheckIn();

                await _unitOfWork.SaveChangesAsync(cancellationToken);
                await _unitOfWork.CommitTransactionAsync(cancellationToken);
            }
            catch
            {
                await _unitOfWork.RollbackTransactionAsync(cancellationToken);
                throw;
            }

            if (_realtimeNotifier is not null)
            {
                await _realtimeNotifier.NotifyBookingChangedAsync(
                    booking.BookingCode,
                    "CheckedIn",
                    $"Khách {booking.GuestName} đã nhận phòng P.{room.RoomNumber}.",
                    cancellationToken);
                await _realtimeNotifier.NotifyRoomRackChangedAsync(
                    room.RoomNumber,
                    room.Status.ToString(),
                    cancellationToken);
            }
        }
    }
}
