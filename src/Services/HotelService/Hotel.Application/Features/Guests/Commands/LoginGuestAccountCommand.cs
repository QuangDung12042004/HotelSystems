using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Commands;

public record LoginGuestAccountCommand(string Phone, string Password) : IRequest<GuestAuthResultDto>;

public class LoginGuestAccountCommandValidator : AbstractValidator<LoginGuestAccountCommand>
{
    public LoginGuestAccountCommandValidator()
    {
        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Vui lòng nhập số điện thoại.");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Vui lòng nhập mật khẩu.");
    }
}

internal class LoginGuestAccountCommandHandler
    : IRequestHandler<LoginGuestAccountCommand, GuestAuthResultDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;

    public LoginGuestAccountCommandHandler(
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
    }

    public async Task<GuestAuthResultDto> Handle(
        LoginGuestAccountCommand request,
        CancellationToken cancellationToken)
    {
        var guest = await _unitOfWork.Guests.GetByPhoneAsync(request.Phone, cancellationToken);
        if (guest is null || !guest.HasAccount || !_passwordHasher.VerifyPassword(request.Password, guest.PasswordHash!))
        {
            throw new DomainException("Số điện thoại hoặc mật khẩu không đúng (hoặc số này chưa đăng ký tài khoản thành viên).");
        }

        return new GuestAuthResultDto(
            guest.Id,
            guest.FullName,
            guest.Phone,
            guest.Email,
            guest.IsVip,
            _jwtTokenGenerator.GenerateGuestToken(guest));
    }
}
