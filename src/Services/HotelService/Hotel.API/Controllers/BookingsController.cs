using Hotel.Application.Features.Bookings.Commands;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/bookings")]
[Authorize(Roles = "Manager, Receptionist")]
public class BookingsController : ControllerBase
{
    private readonly ISender _sender;

    public BookingsController(ISender sender)
    {
        _sender = sender;
    }

    // 0. API công khai cho Khách hàng đặt phòng trực tuyến từ Website
    [AllowAnonymous]
    [HttpPost("public")]
    public async Task<IActionResult> CreatePublicBooking(
        [FromBody] CreateBookingCommand command,
        CancellationToken cancellationToken)
    {
        Guid bookingId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = bookingId });
    }

    // 1. Tạo đơn đặt phòng mới (Có kiểm tra chống trùng lịch)
    [HttpPost]
    public async Task<IActionResult> CreateBooking(
        [FromBody] CreateBookingCommand command,
        CancellationToken cancellationToken)
    {
        Guid bookingId = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { id = bookingId });
    }

    // 2. Khách nhận phòng (Check-in)
    [HttpPut("{id:guid}/check-in")]
    public async Task<IActionResult> CheckIn(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new CheckInBookingCommand(id), cancellationToken);
        return NoContent();
    }

    // 3. Khách trả phòng (Check-out) kèm cộng tiền ăn uống từ POS (nếu có)
    public record CheckOutRequest(decimal AdditionalPosCharges = 0);

    [HttpPut("{id:guid}/check-out")]
    public async Task<IActionResult> CheckOut(
        Guid id,
        [FromBody] CheckOutRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CheckOutBookingCommand(id, request.AdditionalPosCharges);
        await _sender.Send(command, cancellationToken);
        return NoContent();
    }
}