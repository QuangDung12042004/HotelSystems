using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Promos.Commands;

public record TogglePromoCodeCommand(Guid PromoCodeId, bool IsActive) : IRequest;

internal sealed class TogglePromoCodeCommandHandler : IRequestHandler<TogglePromoCodeCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly ICurrentUserService? _currentUser;

    public TogglePromoCodeCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        ICurrentUserService? currentUser = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _currentUser = currentUser;
    }

    public async Task Handle(TogglePromoCodeCommand request, CancellationToken cancellationToken)
    {
        var promo = await _unitOfWork.PromoCodes.GetByIdAsync(request.PromoCodeId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy mã giảm giá {request.PromoCodeId}.");

        promo.ToggleActive(request.IsActive);
        _unitOfWork.PromoCodes.Update(promo);

        await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
            _currentUser?.UserName,
            _currentUser?.Role,
            "PromoCodeToggled",
            "PromoCode",
            promo.Code,
            $"{(request.IsActive ? "Kích hoạt" : "Tạm khóa")} mã giảm giá {promo.Code}.",
            occurredAtUtc: _clock.UtcNow), cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
