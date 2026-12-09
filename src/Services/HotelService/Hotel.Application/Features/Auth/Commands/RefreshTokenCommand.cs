using Hotel.Application.Common.Exceptions;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Auth.Commands;

public record RefreshTokenCommand(string RefreshToken) : IRequest<AuthResultDto>;

internal sealed class RefreshTokenCommandHandler : IRequestHandler<RefreshTokenCommand, AuthResultDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IClock _clock;

    public RefreshTokenCommandHandler(
        IUnitOfWork unitOfWork,
        IJwtTokenGenerator jwtTokenGenerator,
        IClock clock)
    {
        _unitOfWork = unitOfWork;
        _jwtTokenGenerator = jwtTokenGenerator;
        _clock = clock;
    }

    public async Task<AuthResultDto> Handle(RefreshTokenCommand request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            throw new UnauthorizedException("RefreshToken không được để trống.");
        }

        string tokenHash = _jwtTokenGenerator.HashRefreshToken(request.RefreshToken);
        var existing = await _unitOfWork.RefreshTokens.GetByTokenHashAsync(tokenHash, cancellationToken);

        if (existing is null)
        {
            throw new UnauthorizedException("Phiên làm mới đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.");
        }

        // Phát hiện tái sử dụng RefreshToken đã bị thu hồi (Token Reuse Detection) -> khóa toàn bộ phiên của user
        if (existing.RevokedAtUtc is not null)
        {
            await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(existing.UserId, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new UnauthorizedException("Phiên làm mới đăng nhập đã bị thu hồi hoặc hết hạn. Vui lòng đăng nhập lại.");
        }

        if (!existing.IsActive)
        {
            throw new UnauthorizedException("Phiên làm mới đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.");
        }

        var user = existing.User ?? await _unitOfWork.Users.GetByIdAsync(existing.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            existing.Revoke();
            _unitOfWork.RefreshTokens.Update(existing);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new UnauthorizedException("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
        }

        // Xoay vòng (Rotate) RefreshToken mới và thu hồi token cũ
        string newAccessToken = _jwtTokenGenerator.GenerateToken(user);
        string newRawRefresh = _jwtTokenGenerator.GenerateRefreshToken();
        string newHash = _jwtTokenGenerator.HashRefreshToken(newRawRefresh);

        existing.Revoke(replacedByTokenHash: newHash);
        _unitOfWork.RefreshTokens.Update(existing);

        var nextToken = new RefreshToken(user.Id, newHash, _clock.UtcNow.AddDays(7));
        await _unitOfWork.RefreshTokens.AddAsync(nextToken, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new AuthResultDto(
            user.Id,
            user.UserName,
            user.FullName,
            user.Role,
            newAccessToken,
            newRawRefresh);
    }
}
