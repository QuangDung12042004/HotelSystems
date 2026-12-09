using Hotel.Application.Common.Interfaces;
using Hotel.Application.Features.Promos.Commands;
using Hotel.Application.Features.Promos.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/promos")]
public class PromosController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IClock _clock;

    public PromosController(ISender sender, IClock clock)
    {
        _sender = sender;
        _clock = clock;
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var promos = await _sender.Send(new GetPromoCodesQuery(), cancellationToken);
        return Ok(promos);
    }

    [Authorize(Roles = "Admin,Manager")]
    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreatePromoCodeCommand command,
        CancellationToken cancellationToken)
    {
        var created = await _sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    public record TogglePromoRequest(bool IsActive);

    [Authorize(Roles = "Admin,Manager")]
    [HttpPut("{id:guid}/toggle")]
    public async Task<IActionResult> Toggle(
        Guid id,
        [FromBody] TogglePromoRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(new TogglePromoCodeCommand(id, request.IsActive), cancellationToken);
        return NoContent();
    }

    [AllowAnonymous]
    [HttpGet("public/validate")]
    public async Task<IActionResult> ValidatePublic(
        [FromQuery] string code = "",
        [FromQuery] decimal amount = 0m,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new ValidatePromoCodeQuery(code, amount), cancellationToken);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("public/quote")]
    public async Task<IActionResult> GetPublicQuote(
        [FromQuery] Guid roomId,
        [FromQuery] DateTime? checkIn,
        [FromQuery] DateTime? checkOut,
        [FromQuery] bool isVip = false,
        [FromQuery] string? promoCode = null,
        CancellationToken cancellationToken = default)
    {
        DateTime start = (checkIn ?? _clock.HotelToday).Date;
        DateTime end = (checkOut ?? start.AddDays(1)).Date;
        if (end <= start) end = start.AddDays(1);

        var quote = await _sender.Send(
            new GetStayPriceQuoteQuery(roomId, start, end, isVip, promoCode),
            cancellationToken);
        return Ok(quote);
    }
}
