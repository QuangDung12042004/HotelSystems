using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Promos.Queries;

public record ValidatePromoCodeQuery(string Code, decimal OrderAmount) : IRequest<PromoValidationResultDto>;

internal sealed class ValidatePromoCodeQueryHandler : IRequestHandler<ValidatePromoCodeQuery, PromoValidationResultDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;

    public ValidatePromoCodeQueryHandler(IUnitOfWork unitOfWork, IClock clock)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task<PromoValidationResultDto> Handle(ValidatePromoCodeQuery request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Code))
        {
            return new PromoValidationResultDto(false, string.Empty, null, 0m, "Vui lòng nhập mã giảm giá.");
        }

        string normalized = request.Code.Trim().ToUpperInvariant();
        var promo = await _unitOfWork.PromoCodes.GetByCodeAsync(normalized, cancellationToken);
        if (promo is null)
        {
            return new PromoValidationResultDto(false, normalized, null, 0m, $"Mã giảm giá '{normalized}' không tồn tại.");
        }

        try
        {
            decimal discount = promo.CalculateDiscount(request.OrderAmount, _clock.UtcNow);
            return new PromoValidationResultDto(true, promo.Code, promo.Description, discount, "Áp dụng mã giảm giá thành công.");
        }
        catch (DomainException ex)
        {
            return new PromoValidationResultDto(false, promo.Code, promo.Description, 0m, ex.Message);
        }
    }
}
