using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Commands;

public record ToggleUserActiveCommand(Guid TargetUserId, Guid CurrentUserId, bool IsActive) : IRequest;

public class ToggleUserActiveCommandHandler : IRequestHandler<ToggleUserActiveCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public ToggleUserActiveCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task Handle(ToggleUserActiveCommand request, CancellationToken ct)
    {
        if (request.TargetUserId == request.CurrentUserId && !request.IsActive)
            throw new DomainException("Bạn không thể tự vô hiệu hóa tài khoản đang đăng nhập.");

        var user = await _unitOfWork.Users.GetByIdAsync(request.TargetUserId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản nhân viên.");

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
        await _unitOfWork.SaveChangesAsync(ct);
    }
}
