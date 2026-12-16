namespace Hotel.Application.Common.Interfaces;

public record PosChargeSyncInput(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal TotalAmount,
    DateTime OccurredAtUtc);

public record PosRefundSyncInput(
    Guid EventId,
    Guid OrderId,
    string OrderCode,
    Guid BookingId,
    string? RoomNumber,
    decimal RefundAmount,
    string? Reason,
    DateTime OccurredAtUtc);

public record PosChargeSyncResult(
    bool Applied,
    bool AlreadyProcessed,
    string BookingCode,
    decimal NewTotalAmount);

public interface IPosChargeSyncService
{
    Task<PosChargeSyncResult> ApplyPosRoomChargeAsync(
        PosChargeSyncInput input,
        CancellationToken cancellationToken = default);

    Task<PosChargeSyncResult> RefundPosRoomChargeAsync(
        PosRefundSyncInput input,
        CancellationToken cancellationToken = default);
}
