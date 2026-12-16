using Hotel.Application.Common.Interfaces;
using Hotel.Application.Features.Auth.Commands;
using Hotel.Application.Features.System.Commands;
using Hotel.Application.Features.System.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly ISender _sender;
        private readonly ICurrentUserService _currentUser;

        public AuthController(ISender sender, ICurrentUserService currentUser)
        {
            _sender = sender;
            _currentUser = currentUser;
        }

        [Authorize(Roles = "Admin,Manager")]
        [HttpPost("register")]
        public async Task<IActionResult> Register(
            [FromBody] RegisterUserCommand command,
            CancellationToken cancellationToken)
        {
            Guid userId = await _sender.Send(command, cancellationToken);
            return StatusCode(StatusCodes.Status201Created, new { UserId = userId });
        }

        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<IActionResult> Login(
            [FromBody] LoginUserCommand command,
            CancellationToken cancellationToken)
        {
            var result = await _sender.Send(command, cancellationToken);
            return Ok(result);
        }

        public record RefreshRequest(string RefreshToken);

        [AllowAnonymous]
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh(
            [FromBody] RefreshRequest request,
            CancellationToken cancellationToken)
        {
            var result = await _sender.Send(new RefreshTokenCommand(request.RefreshToken), cancellationToken);
            return Ok(result);
        }

        public record LogoutRequest(string? RefreshToken = null);

        [AllowAnonymous]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout(
            [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] LogoutRequest? request = null,
            CancellationToken cancellationToken = default)
        {
            await _sender.Send(new LogoutUserCommand(request?.RefreshToken, _currentUser.UserId), cancellationToken);
            return NoContent();
        }

        public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

        [Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
        [HttpPut("change-password")]
        public async Task<IActionResult> ChangePassword(
            [FromBody] ChangePasswordRequest request,
            CancellationToken cancellationToken)
        {
            if (!_currentUser.UserId.HasValue)
            {
                return Unauthorized(new { message = "Không xác định được tài khoản đang đăng nhập." });
            }

            await _sender.Send(
                new ChangePasswordCommand(_currentUser.UserId.Value, request.CurrentPassword, request.NewPassword),
                cancellationToken);
            return NoContent();
        }

        [Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
        [HttpPost("logout-all")]
        public async Task<IActionResult> LogoutAllDevices(CancellationToken cancellationToken)
        {
            if (!_currentUser.UserId.HasValue)
            {
                return Unauthorized(new { message = "Không xác định được tài khoản đang đăng nhập." });
            }

            await _sender.Send(new LogoutUserCommand(RefreshToken: null, UserId: _currentUser.UserId.Value), cancellationToken);
            return Ok(new { message = "Đã thu hồi phiên đăng nhập trên tất cả thiết bị." });
        }

        [Authorize(Roles = "Admin,Manager")]
        [HttpGet("email-status")]
        public async Task<IActionResult> GetEmailStatus(CancellationToken cancellationToken)
        {
            var status = await _sender.Send(new GetEmailStatusQuery(), cancellationToken);
            return Ok(status);
        }

        public record TestEmailRequest(string ToEmail);

        [Authorize(Roles = "Admin,Manager")]
        [HttpPost("test-email")]
        public async Task<IActionResult> SendTestEmail(
            [FromBody] TestEmailRequest request,
            CancellationToken cancellationToken)
        {
            var result = await _sender.Send(
                new SendTestEmailCommand(request.ToEmail ?? string.Empty, _currentUser.UserName),
                cancellationToken);

            return Accepted(new
            {
                isSmtpConfigured = result.IsSmtpConfigured,
                message = result.Message
            });
        }
    }
}
