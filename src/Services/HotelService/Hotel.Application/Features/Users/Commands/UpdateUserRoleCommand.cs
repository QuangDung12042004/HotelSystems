using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Commands;

public record UpdateUserRoleCommand(Guid TargetUserId, Guid CurrentUserId, string NewRole) : IRequest;

internal class UpdateUserRoleCommandHandler : IRequestHandler<UpdateUserRoleCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public UpdateUserRoleCommandHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task Handle(UpdateUserRoleCommand request, CancellationToken cancellationToken)
    {
        if (request.TargetUserId == request.CurrentUserId)
        {
            throw new DomainException("Bạn không thể tự thay đổi vai trò của tài khoản đang đăng nhập.");
        }

        var user = await _unitOfWork.Users.GetByIdAsync(request.TargetUserId, cancellationToken)
            ?? throw new DomainException("Không tìm thấy tài khoản nhân viên.");

        user.UpdateRole(request.NewRole);
        _unitOfWork.Users.Update(user);
        await _unitOfWork.RefreshTokens.RevokeAllForUserAsync(user.Id, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
