using Hotel.Application.Common.Interfaces;
using Hotel.Application.Features.Users.Commands;
using Hotel.Application.Features.Users.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin,Manager")]
public class UsersController : ControllerBase
{
    private readonly ISender _sender;
    private readonly ICurrentUserService _currentUser;

    public UsersController(ISender sender, ICurrentUserService currentUser)
    {
        _sender = sender;
        _currentUser = currentUser;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var users = await _sender.Send(new GetUsersQuery(), ct);
        return Ok(users);
    }

    public record ToggleActiveRequest(bool IsActive);

    [HttpPut("{id:guid}/status")]
    public async Task<IActionResult> ToggleStatus(Guid id, [FromBody] ToggleActiveRequest req, CancellationToken ct)
    {
        Guid currentUserId = _currentUser.UserId ?? Guid.Empty;
        await _sender.Send(new ToggleUserActiveCommand(id, currentUserId, req.IsActive), ct);
        return NoContent();
    }

    public record ResetPasswordRequest(string NewPassword);

    [HttpPut("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, [FromBody] ResetPasswordRequest req, CancellationToken ct)
    {
        await _sender.Send(new ResetUserPasswordCommand(id, req.NewPassword), ct);
        return NoContent();
    }

    public record UpdateRoleRequest(string Role);

    [HttpPut("{id:guid}/role")]
    public async Task<IActionResult> UpdateRole(Guid id, [FromBody] UpdateRoleRequest req, CancellationToken ct)
    {
        Guid currentUserId = _currentUser.UserId ?? Guid.Empty;
        await _sender.Send(new UpdateUserRoleCommand(id, currentUserId, req.Role), ct);
        return NoContent();
    }
}
