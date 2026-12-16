using Hotel.Application.Features.Bookings.Commands;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/bookings")]
[Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
public class PosSyncController : ControllerBase
{
    private readonly ISender _sender;

    public PosSyncController(ISender sender)
    {
        _sender = sender;
    }

    public record ApplyPosChargeRequest(
        Guid EventId,
        Guid OrderId,
        string OrderCode,
        string? RoomNumber,
        decimal TotalAmount,
        DateTime? OccurredAtUtc = null);

    // Đồng bộ phí POS trực tiếp qua HTTP Fallback (khi RabbitMQ không bật) — idempotent theo EventId/OrderId
    [HttpPost("{id:guid}/pos-charge")]
    public async Task<IActionResult> ApplyPosCharge(
        Guid id,
        [FromBody] ApplyPosChargeRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new ApplyPosRoomChargeCommand(
                request.EventId,
                request.OrderId,
                request.OrderCode,
                id,
                request.RoomNumber,
                request.TotalAmount,
                request.OccurredAtUtc),
            cancellationToken);

        return Ok(result);
    }

    public record RefundPosChargeRequest(
        Guid EventId,
        Guid OrderId,
        string OrderCode,
        string? RoomNumber,
        decimal RefundAmount,
        string? Reason = null,
        DateTime? OccurredAtUtc = null);

    // Đồng bộ hoàn tiền khi hủy đơn POS đã treo phòng (idempotent theo ReferenceCode POS-REFUND-{OrderCode})
    [HttpPost("{id:guid}/pos-refund")]
    public async Task<IActionResult> RefundPosCharge(
        Guid id,
        [FromBody] RefundPosChargeRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            new RefundPosRoomChargeCommand(
                request.EventId,
                request.OrderId,
                request.OrderCode,
                id,
                request.RoomNumber,
                request.RefundAmount,
                request.Reason,
                request.OccurredAtUtc),
            cancellationToken);

        return Ok(result);
    }
}
