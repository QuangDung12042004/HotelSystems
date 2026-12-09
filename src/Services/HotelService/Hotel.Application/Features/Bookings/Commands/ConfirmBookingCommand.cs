using FluentValidation;
using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record ConfirmBookingCommand(Guid BookingId) : IRequest;

public class ConfirmBookingCommandValidator : AbstractValidator<ConfirmBookingCommand>
{
    public ConfirmBookingCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");
    }
}

internal sealed class ConfirmBookingCommandHandler : IRequestHandler<ConfirmBookingCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IBookingNotificationService? _notificationService;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public ConfirmBookingCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IBookingNotificationService? notificationService = null,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _notificationService = notificationService;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task Handle(ConfirmBookingCommand request, CancellationToken cancellationToken)
    {
        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        booking.Confirm(_clock.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyBookingChangedAsync(
                booking.BookingCode,
                "Confirmed",
                $"Đơn {booking.BookingCode} đã được xác nhận.",
                cancellationToken);
        }

        if (_notificationService is not null && booking.GuestId.HasValue)
        {
            var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
            if (!string.IsNullOrWhiteSpace(guest?.Email))
            {
                await _notificationService.QueueBookingConfirmationAsync(
                    guest.Email,
                    booking,
                    booking.Room?.RoomNumber ?? string.Empty,
                    booking.Room?.RoomType?.Name ?? string.Empty,
                    cancellationToken);
            }
        }
    }
}
