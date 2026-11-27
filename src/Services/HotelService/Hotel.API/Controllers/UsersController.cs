using Hotel.Application.Features.Users.Commands;
using Hotel.Application.Features.Users.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin,Manager")]
public class UsersController : ControllerBase
{
    private readonly ISender _sender;
    public UsersController(ISender sender) => _sender = sender;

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
        string? sub = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        Guid.TryParse(sub, out Guid currentUserId);
        await _sender.Send(new ToggleUserActiveCommand(id, currentUserId, req.IsActive), ct);
        return NoContent();
    }
}