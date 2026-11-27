using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Application.Features.Auth.Commands
{
    public record AuthResultDto(
        Guid UserId,
        string UserName,
        string FullName,
        string Role,
        string AccessToken);
    public record LoginUserCommand(string Username, string Password) : IRequest<AuthResultDto>;
    internal class LoginUserCommandHandler : IRequestHandler<LoginUserCommand, AuthResultDto>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher _passwordHasher;
        private readonly IJwtTokenGenerator _jwtTokenGenerator;
        public LoginUserCommandHandler(
            IUnitOfWork unitOfWork,
            IPasswordHasher passwordHasher,
            IJwtTokenGenerator jwtTokenGenerator)
        {
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
            _jwtTokenGenerator = jwtTokenGenerator;
        }

        public async Task<AuthResultDto> Handle(LoginUserCommand request, CancellationToken cancellationToken)
        {
            var user = await _unitOfWork.Users.GetByUserNameAsync(request.Username, cancellationToken);
            if (user == null || !_passwordHasher.VerifyPassword(request.Password, user.PasswordHash))
            {
                throw new DomainException("Tên đăng nhập hoặc mật khẩu không đúng.");
            }
            if (!user.IsActive)
            {
                throw new DomainException("Tài khoản của bạn đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
            }
            string token = _jwtTokenGenerator.GenerateToken(user);
            return new AuthResultDto(
                user.Id,
                user.UserName,
                user.FullName,
                user.Role,
                token);
        }
    }
}
