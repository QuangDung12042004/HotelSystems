using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Promos.Commands;

public record CreatePromoCodeCommand(
    string Code,
    string Description,
    DiscountType DiscountType,
    decimal DiscountValue,
    decimal? MaxDiscountAmount,
    decimal MinOrderAmount,
    DateTime ValidFromUtc,
    DateTime ValidToUtc,
    int MaxUses = 0) : IRequest<PromoCodeDto>;

public class CreatePromoCodeCommandValidator : AbstractValidator<CreatePromoCodeCommand>
{
    public CreatePromoCodeCommandValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("Mã giảm giá không được để trống.")
            .MaximumLength(32).WithMessage("Mã giảm giá tối đa 32 ký tự.")
            .Matches("^[A-Za-z0-9_-]+$").WithMessage("Mã giảm giá chỉ được chứa chữ cái, số, '-' hoặc '_'.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Mô tả mã giảm giá không được để trống.")
            .MaximumLength(250).WithMessage("Mô tả tối đa 250 ký tự.");

        RuleFor(x => x.DiscountValue)
            .GreaterThan(0).WithMessage("Giá trị giảm phải lớn hơn 0.");

        RuleFor(x => x.DiscountValue)
            .LessThanOrEqualTo(100).WithMessage("Mức giảm theo % không được vượt quá 100%.")
            .When(x => x.DiscountType == DiscountType.Percent);

        RuleFor(x => x.MinOrderAmount)
            .GreaterThanOrEqualTo(0).WithMessage("Giá trị đơn tối thiểu không được âm.");

        RuleFor(x => x.MaxUses)
            .GreaterThanOrEqualTo(0).WithMessage("Số lượt tối đa không được âm.");
    }
}

internal sealed class CreatePromoCodeCommandHandler : IRequestHandler<CreatePromoCodeCommand, PromoCodeDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly ICurrentUserService? _currentUser;

    public CreatePromoCodeCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        ICurrentUserService? currentUser = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _currentUser = currentUser;
    }

    public async Task<PromoCodeDto> Handle(CreatePromoCodeCommand request, CancellationToken cancellationToken)
    {
        string normalized = request.Code.Trim().ToUpperInvariant();
        if (await _unitOfWork.PromoCodes.IsCodeExistsAsync(normalized, cancellationToken))
        {
            throw new DomainException($"Mã giảm giá '{normalized}' đã tồn tại.");
        }

        var promo = new PromoCode(
            normalized,
            request.Description,
            request.DiscountType,
            request.DiscountValue,
            request.MaxDiscountAmount,
            request.MinOrderAmount,
            request.ValidFromUtc,
            request.ValidToUtc,
            request.MaxUses);

        await _unitOfWork.PromoCodes.AddAsync(promo, cancellationToken);
        await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
            _currentUser?.UserName,
            _currentUser?.Role,
            "PromoCodeCreated",
            "PromoCode",
            promo.Code,
            $"Tạo mã giảm giá {promo.Code} ({promo.Description}).",
            occurredAtUtc: _clock.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new PromoCodeDto(
            promo.Id,
            promo.Code,
            promo.Description,
            promo.DiscountType,
            promo.DiscountValue,
            promo.MaxDiscountAmount,
            promo.MinOrderAmount,
            promo.ValidFromUtc,
            promo.ValidToUtc,
            promo.MaxUses,
            promo.CurrentUses,
            promo.IsActive,
            promo.CreatedAt);
    }
}
