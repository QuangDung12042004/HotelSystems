using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Auth.Commands;

public record LogoutUserCommand(string? RefreshToken, Guid? UserId = null) : IRequest;

internal class LogoutUserCommandHandler : IRequestHandler<LogoutUserCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;

    public LogoutUserCommandHandler(
        IUnitOfWork unitOfWork,
        IJwtTokenGenerator jwtTokenGenerator)
    {
        _unitOfWork = unitOfWork;
        _jwtTokenGenerator = jwtTokenGenerator;
    }

    public async Task Handle(LogoutUserCommand request, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            string hash = _jwtTokenGenerator.HashRefreshToken(request.RefreshToken);
            var existing = await _unitOfWork.RefreshTokens.GetByTokenHashAsync(hash, cancellationToken);
            if (existing is not null && existing.IsActive)
            {
                existing.Revoke();
                _unitOfWork.RefreshTokens.Update(existing);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
            }
            return;
        }

        if (request.UserId.HasValue && request.UserId.Value != Guid.Empty)
        {
            await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(request.UserId.Value, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }
}
