using Hotel.Application.Features.Bookings.Commands;
using Hotel.Application.Features.Bookings.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/bookings")]
[Authorize(Roles = "Admin,Manager,Receptionist")]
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

    // 0b. API công khai tra cứu đơn đặt phòng bằng Mã Booking + Số điện thoại
    [AllowAnonymous]
    [HttpGet("public/lookup")]
    public async Task<IActionResult> LookupPublicBooking(
        [FromQuery] string code = "",
        [FromQuery] string phone = "",
        CancellationToken cancellationToken = default)
    {
        var booking = await _sender.Send(
            new LookupPublicBookingQuery(code, phone),
            cancellationToken);

        if (booking is null)
        {
            return NotFound(new { message = "Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập." });
        }

        return Ok(booking);
    }

    public record PublicCancelBookingRequest(string Code = "", string Phone = "");

    // 0c. API công khai cho phép khách tự hủy đơn Pending/Confirmed bằng Mã Booking + Số điện thoại
    [AllowAnonymous]
    [HttpPost("public/cancel")]
    public async Task<IActionResult> CancelPublicBooking(
        [FromBody] PublicCancelBookingRequest request,
        CancellationToken cancellationToken = default)
    {
        var cancelled = await _sender.Send(
            new CancelPublicBookingCommand(request.Code, request.Phone),
            cancellationToken);

        if (cancelled is null)
        {
            return NotFound(new { message = "Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập." });
        }

        return Ok(cancelled);
    }

    [HttpGet]
    public async Task<IActionResult> GetBookings(
    [FromQuery] int? status,
    [FromQuery] string? q,
    CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new GetBookingsQuery(status, q), cancellationToken);
        return Ok(result);
    }

    [HttpPut("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new CancelBookingCommand(id), cancellationToken);
        return NoContent();
    }

    public record ExtendHoldRequest(int Minutes = 60, string? Note = null);

    [HttpPut("{id:guid}/extend-hold")]
    public async Task<IActionResult> ExtendHold(
        Guid id,
        [FromBody] ExtendHoldRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(new ExtendBookingHoldCommand(id, request.Minutes, request.Note), cancellationToken);
        return NoContent();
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