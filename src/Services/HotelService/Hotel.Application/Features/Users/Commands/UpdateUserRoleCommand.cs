using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Commands;

public record UpdateUserRoleCommand(Guid TargetUserId, Guid CurrentUserId, string NewRole) : IRequest;

internal class UpdateUserRoleCommandHandler : IRequestHandler<UpdateUserRoleCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService? _currentUser;
    private readonly IClock? _clock;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public UpdateUserRoleCommandHandler(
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

    public async Task Handle(UpdateUserRoleCommand request, CancellationToken cancellationToken)
    {
        if (request.TargetUserId == request.CurrentUserId)
        {
            throw new DomainException("Bạn không thể tự thay đổi vai trò của tài khoản đang đăng nhập.");
        }

        var user = await _unitOfWork.Users.GetByIdAsync(request.TargetUserId, cancellationToken)
            ?? throw new DomainException("Không tìm thấy tài khoản nhân viên.");

        bool callerIsNonAdmin = !string.IsNullOrWhiteSpace(_currentUser?.Role)
            && !string.Equals(_currentUser.Role, "Admin", StringComparison.OrdinalIgnoreCase);
        if (callerIsNonAdmin && (
            string.Equals(user.Role, "Admin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(request.NewRole?.Trim(), "Admin", StringComparison.OrdinalIgnoreCase)))
        {
            throw new UnauthorizedAccessException("Chỉ tài khoản Admin mới có quyền thay đổi hoặc cấp vai trò Admin.");
        }

        string oldRole = user.Role;
        user.UpdateRole(request.NewRole);
        _unitOfWork.Users.Update(user);
        await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(user.Id, cancellationToken);
        await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
            _currentUser?.UserName,
            _currentUser?.Role,
            "UserRoleChanged",
            "User",
            user.UserName,
            $"Đổi vai trò nhân viên {user.UserName}: {oldRole} → {user.Role}.",
            occurredAtUtc: _clock?.UtcNow), cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyUserSessionRevokedAsync(
                user.Id,
                $"Vai trò tài khoản của bạn vừa được đổi sang {user.Role}. Vui lòng đăng nhập lại.",
                cancellationToken);
        }
    }
}
