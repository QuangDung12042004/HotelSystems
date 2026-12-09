using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Commands;

public record ToggleUserActiveCommand(Guid TargetUserId, Guid CurrentUserId, bool IsActive) : IRequest;

public class ToggleUserActiveCommandHandler : IRequestHandler<ToggleUserActiveCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService? _currentUser;
    private readonly IClock? _clock;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public ToggleUserActiveCommandHandler(
        IUnitOfWork unitOfWork,
        ICurrentUserService? currentUser = null,
        IClock? clock = null,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _clock = clock;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task Handle(ToggleUserActiveCommand request, CancellationToken ct)
    {
        if (request.TargetUserId == request.CurrentUserId && !request.IsActive)
            throw new DomainException("Bạn không thể tự vô hiệu hóa tài khoản đang đăng nhập.");

        var user = await _unitOfWork.Users.GetByIdAsync(request.TargetUserId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản nhân viên.");

        bool callerIsNonAdmin = !string.IsNullOrWhiteSpace(_currentUser?.Role)
            && !string.Equals(_currentUser.Role, "Admin", StringComparison.OrdinalIgnoreCase);
        if (callerIsNonAdmin && string.Equals(user.Role, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Chỉ tài khoản Admin mới có quyền khóa hoặc mở khóa tài khoản Admin.");
        }

        if (request.IsActive)
        {
            user.Activate();
        }
        else
        {
            user.Deactivate();
            // Thu hồi ngay lập tức mọi RefreshToken đang hoạt động khi khóa tài khoản
            await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(user.Id, ct);
        }

        _unitOfWork.Users.Update(user);
        await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
            _currentUser?.UserName,
            _currentUser?.Role,
            request.IsActive ? "UserActivated" : "UserDeactivated",
            "User",
            user.UserName,
            $"{(request.IsActive ? "Mở khóa" : "Khóa")} tài khoản nhân viên {user.UserName} ({user.FullName}).",
            occurredAtUtc: _clock?.UtcNow), ct);
        await _unitOfWork.SaveChangesAsync(ct);

        if (!request.IsActive && _realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyUserSessionRevokedAsync(
                user.Id,
                "Tài khoản của bạn vừa bị quản trị viên khóa.",
                ct);
        }
    }
}
