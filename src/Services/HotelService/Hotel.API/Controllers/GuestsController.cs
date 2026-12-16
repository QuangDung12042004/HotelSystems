using Hotel.Application.Common.Interfaces;
using Hotel.Application.Features.Guests.Commands;
using Hotel.Application.Features.Guests.Queries;
using Hotel.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/guests")]
public class GuestsController : ControllerBase
{
    private readonly ISender _sender;
    private readonly ICurrentUserService _currentUser;

    public GuestsController(ISender sender, ICurrentUserService currentUser)
    {
        _sender = sender;
        _currentUser = currentUser;
    }

    // 0a. Đăng ký tài khoản thành viên Khách hàng (SĐT + Mật khẩu)
    [AllowAnonymous]
    [HttpPost("public/register")]
    public async Task<IActionResult> RegisterPublicGuest(
        [FromBody] RegisterGuestAccountCommand command,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    // 0b. Đăng nhập tài khoản thành viên Khách hàng
    [AllowAnonymous]
    [HttpPost("public/login")]
    public async Task<IActionResult> LoginPublicGuest(
        [FromBody] LoginGuestAccountCommand command,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(command, cancellationToken);
        return Ok(result);
    }

    // 0c. Lấy danh sách đơn đặt phòng của chính khách hàng đang đăng nhập (kèm trạng thái đặt cọc)
    [Authorize(Roles = "Guest")]
    [HttpGet("public/me/bookings")]
    public async Task<IActionResult> GetMyBookings(CancellationToken cancellationToken = default)
    {
        if (!_currentUser.UserId.HasValue)
        {
            return Unauthorized(new { message = "Phiên đăng nhập khách hàng không hợp lệ." });
        }

        var bookings = await _sender.Send(new GetMyGuestBookingsQuery(_currentUser.UserId.Value), cancellationToken);
        return Ok(bookings);
    }

    public record ChangeGuestPasswordRequest(string CurrentPassword, string NewPassword);

    // 0d. Đổi mật khẩu dành riêng cho tài khoản thành viên Khách hàng
    [Authorize(Roles = "Guest")]
    [HttpPut("public/me/change-password")]
    public async Task<IActionResult> ChangeMyPassword(
        [FromBody] ChangeGuestPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.UserId.HasValue)
        {
            return Unauthorized(new { message = "Phiên đăng nhập khách hàng không hợp lệ." });
        }

        await _sender.Send(
            new ChangeGuestPasswordCommand(_currentUser.UserId.Value, request.CurrentPassword, request.NewPassword),
            cancellationToken);
        return NoContent();
    }

    [Authorize(Roles = "Admin,Manager,Receptionist")]
    [HttpGet]
    public async Task<IActionResult> GetGuests(
        [FromQuery] string? q = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetGuestsQuery(q), cancellationToken);
        return Ok(result);
    }

    [Authorize(Roles = "Admin,Manager,Receptionist")]
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetGuestById(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var detail = await _sender.Send(new GetGuestDetailQuery(id), cancellationToken);
        if (detail is null)
        {
            return NotFound(new { message = "Không tìm thấy hồ sơ khách hàng." });
        }

        return Ok(detail);
    }

    public record UpdateGuestRequest(
        string FullName,
        string Phone,
        string? Email = null,
        IdentityType? IdentityType = null,
        string? IdentityNumber = null,
        string? Nationality = "VN",
        DateTime? DateOfBirth = null,
        bool IsVip = false,
        string? Notes = null);

    [Authorize(Roles = "Admin,Manager,Receptionist")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateGuest(
        Guid id,
        [FromBody] UpdateGuestRequest request,
        CancellationToken cancellationToken = default)
    {
        await _sender.Send(
            new UpdateGuestCommand(
                id,
                request.FullName,
                request.Phone,
                request.Email,
                request.IdentityType,
                request.IdentityNumber,
                request.Nationality,
                request.DateOfBirth,
                request.IsVip,
                request.Notes),
            cancellationToken);

        return NoContent();
    }
}
