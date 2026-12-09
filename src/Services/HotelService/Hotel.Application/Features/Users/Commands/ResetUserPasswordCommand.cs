using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Commands;

public record ResetUserPasswordCommand(Guid TargetUserId, string NewPassword) : IRequest;

public class ResetUserPasswordCommandValidator : AbstractValidator<ResetUserPasswordCommand>
{
    public ResetUserPasswordCommandValidator()
    {
        RuleFor(x => x.TargetUserId)
            .NotEmpty().WithMessage("Mã nhân viên không hợp lệ.");

        RuleFor(x => x.NewPassword)
            .NotEmpty().WithMessage("Mật khẩu mới không được để trống.")
            .MinimumLength(6).WithMessage("Mật khẩu mới phải có ít nhất 6 ký tự.");
    }
}

internal class ResetUserPasswordCommandHandler : IRequestHandler<ResetUserPasswordCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ICurrentUserService? _currentUser;
    private readonly IClock? _clock;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public ResetUserPasswordCommandHandler(
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        ICurrentUserService? currentUser = null,
        IClock? clock = null,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _currentUser = currentUser;
        _clock = clock;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task Handle(ResetUserPasswordCommand request, CancellationToken cancellationToken)
    {
        var user = await _unitOfWork.Users.GetByIdAsync(request.TargetUserId, cancellationToken)
            ?? throw new DomainException("Không tìm thấy tài khoản nhân viên.");

        bool callerIsNonAdmin = !string.IsNullOrWhiteSpace(_currentUser?.Role)
            && !string.Equals(_currentUser.Role, "Admin", StringComparison.OrdinalIgnoreCase);
        if (callerIsNonAdmin && string.Equals(user.Role, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Chỉ tài khoản Admin mới có quyền đặt lại mật khẩu của tài khoản Admin.");
        }

        user.ChangePassword(_passwordHasher.HashPassword(request.NewPassword));
        _unitOfWork.Users.Update(user);

        // Bắt buộc nhân viên đăng nhập lại bằng mật khẩu mới
        await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(user.Id, cancellationToken);
        await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
            _currentUser?.UserName,
            _currentUser?.Role,
            "UserPasswordReset",
            "User",
            user.UserName,
            $"Đặt lại mật khẩu cho tài khoản {user.UserName} ({user.FullName}).",
            occurredAtUtc: _clock?.UtcNow), cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyUserSessionRevokedAsync(
                user.Id,
                "Mật khẩu tài khoản của bạn vừa được quản trị viên đặt lại. Vui lòng đăng nhập lại.",
                cancellationToken);
        }
    }
}
