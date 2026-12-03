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
}
