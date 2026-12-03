using Hotel.Application.DTOs;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Queries;

public record GetGuestsQuery(string? Keyword = null) : IRequest<IReadOnlyList<GuestSummaryDto>>;

internal class GetGuestsQueryHandler : IRequestHandler<GetGuestsQuery, IReadOnlyList<GuestSummaryDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetGuestsQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<GuestSummaryDto>> Handle(
        GetGuestsQuery request,
        CancellationToken cancellationToken)
    {
        var guests = await _unitOfWork.Guests.SearchAsync(request.Keyword, cancellationToken);

        return guests
            .Select(g => new GuestSummaryDto(
                g.Id,
                g.FullName,
                g.Phone,
                g.Email,
                g.IdentityType,
                g.IdentityType?.ToString(),
                g.IdentityNumber,
                g.Nationality,
                g.DateOfBirth,
                g.IsVip,
                g.Notes,
                g.CreatedAt))
            .ToList()
            .AsReadOnly();
    }
}
