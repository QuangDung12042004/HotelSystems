using FluentValidation;
using Hotel.Application.Common.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record RefundPosRoomChargeCommand(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal RefundAmount,
    string? Reason = null,
    DateTime? OccurredAtUtc = null) : IRequest<PosChargeSyncResult>;

public class RefundPosRoomChargeCommandValidator : AbstractValidator<RefundPosRoomChargeCommand>
{
    public RefundPosRoomChargeCommandValidator()
    {
        RuleFor(x => x.OrderId)
            .NotEmpty().WithMessage("Mã đơn POS (OrderId) không được để trống.");

        RuleFor(x => x.OrderCode)
            .NotEmpty().WithMessage("Mã hiển thị đơn POS (OrderCode) không được để trống.")
            .MaximumLength(30).WithMessage("Mã đơn POS tối đa 30 ký tự.");

        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng (BookingId) không được để trống.");

        RuleFor(x => x.RefundAmount)
            .GreaterThan(0).WithMessage("Số tiền hoàn hủy đơn POS phải lớn hơn 0.");
    }
}

internal sealed class RefundPosRoomChargeCommandHandler
    : IRequestHandler<RefundPosRoomChargeCommand, PosChargeSyncResult>
{
    private readonly IPosChargeSyncService _posChargeSyncService;
    private readonly IClock _clock;

    public RefundPosRoomChargeCommandHandler(
        IPosChargeSyncService posChargeSyncService,
        IClock clock)
    {
        _posChargeSyncService = posChargeSyncService;
        _clock = clock;
    }

    public Task<PosChargeSyncResult> Handle(
        RefundPosRoomChargeCommand request,
        CancellationToken cancellationToken)
    {
        Guid eventId = request.EventId == Guid.Empty ? Guid.NewGuid() : request.EventId;
        DateTime occurredAtUtc = request.OccurredAtUtc ?? _clock.UtcNow;

        return _posChargeSyncService.RefundPosRoomChargeAsync(
            new PosRefundSyncInput(
                eventId,
                request.OrderId,
                request.OrderCode,
                request.BookingId,
                request.RoomNumber,
                request.RefundAmount,
                request.Reason,
                occurredAtUtc),
            cancellationToken);
    }
}
