using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Auth.Commands
{
    public record RegisterUserCommand(
        string UserName,
        string Password,
        string FullName,
        string Role) : IRequest<Guid>;
    public class RegisterUserCommandHandler : IRequestHandler<RegisterUserCommand, Guid>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher _passwordHasher;
        private readonly ICurrentUserService? _currentUser;

        public RegisterUserCommandHandler(
            IUnitOfWork unitOfWork,
            IPasswordHasher passwordHasher,
            ICurrentUserService? currentUser = null)
        {
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
            _currentUser = currentUser;
        }
        public async Task<Guid> Handle(RegisterUserCommand request, CancellationToken cancellationToken)
        {
            if (!string.IsNullOrWhiteSpace(_currentUser?.Role)
                && !string.Equals(_currentUser.Role, "Admin", StringComparison.OrdinalIgnoreCase)
                && string.Equals(request.Role?.Trim(), "Admin", StringComparison.OrdinalIgnoreCase))
            {
                throw new UnauthorizedAccessException("Chỉ tài khoản Admin mới có quyền tạo tài khoản vai trò Admin.");
            }

            if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            {
                throw new DomainException("Mật khẩu phải có ít nhất 6 ký tự.");
            }
            bool exists = await _unitOfWork.Users.IsUsernameExistsAsync(request.UserName, cancellationToken);
            if (exists)
            {
                throw new DomainException($"Tên đăng nhập {request.UserName} đã tồn tại.");
            }
            string passwordHash = _passwordHasher.HashPassword(request.Password);
            var user = new AppUser(
                request.UserName,
                passwordHash,
                request.FullName,
                request.Role);
            await _unitOfWork.Users.AddAsync(user, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return user.Id;
        }
    }
}
