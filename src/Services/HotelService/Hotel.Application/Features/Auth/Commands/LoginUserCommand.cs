using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Auth.Commands
{
    public record AuthResultDto(
        Guid UserId,
        string UserName,
        string FullName,
        string Role,
        string AccessToken,
        string RefreshToken = "");

    public record LoginUserCommand(string Username, string Password) : IRequest<AuthResultDto>;

    internal class LoginUserCommandHandler : IRequestHandler<LoginUserCommand, AuthResultDto>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher _passwordHasher;
        private readonly IJwtTokenGenerator _jwtTokenGenerator;
        private readonly IClock _clock;

        public LoginUserCommandHandler(
            IUnitOfWork unitOfWork,
            IPasswordHasher passwordHasher,
            IJwtTokenGenerator jwtTokenGenerator,
            IClock clock)
        {
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
            _jwtTokenGenerator = jwtTokenGenerator;
            _clock = clock;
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

            string accessToken = _jwtTokenGenerator.GenerateToken(user);
            string rawRefreshToken = _jwtTokenGenerator.GenerateRefreshToken();
            string tokenHash = _jwtTokenGenerator.HashRefreshToken(rawRefreshToken);

            var refreshTokenEntity = new RefreshToken(
                user.Id,
                tokenHash,
                _clock.UtcNow.AddDays(7));

            await _unitOfWork.RefreshTokens.AddAsync(refreshTokenEntity, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new AuthResultDto(
                user.Id,
                user.UserName,
                user.FullName,
                user.Role,
                accessToken,
                rawRefreshToken);
        }
    }
}
