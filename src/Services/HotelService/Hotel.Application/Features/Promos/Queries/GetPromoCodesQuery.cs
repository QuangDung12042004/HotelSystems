using Hotel.Application.DTOs;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Promos.Queries;

public record GetPromoCodesQuery : IRequest<IReadOnlyList<PromoCodeDto>>;

internal sealed class GetPromoCodesQueryHandler : IRequestHandler<GetPromoCodesQuery, IReadOnlyList<PromoCodeDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetPromoCodesQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<PromoCodeDto>> Handle(GetPromoCodesQuery request, CancellationToken cancellationToken)
    {
        var promos = await _unitOfWork.PromoCodes.GetAllAsync(cancellationToken);
        return promos
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new PromoCodeDto(
                p.Id,
                p.Code,
                p.Description,
                p.DiscountType,
                p.DiscountValue,
                p.MaxDiscountAmount,
                p.MinOrderAmount,
                p.ValidFromUtc,
                p.ValidToUtc,
                p.MaxUses,
                p.CurrentUses,
                p.IsActive,
                p.CreatedAt))
            .ToList();
    }
}
