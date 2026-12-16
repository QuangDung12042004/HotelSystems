using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Commands;

public record RegisterGuestAccountCommand(
    string FullName,
    string Phone,
    string? Email,
    string Password) : IRequest<GuestAuthResultDto>;

public class RegisterGuestAccountCommandValidator : AbstractValidator<RegisterGuestAccountCommand>
{
    public RegisterGuestAccountCommandValidator()
    {
        RuleFor(x => x.FullName)
            .NotEmpty().WithMessage("Họ và tên không được để trống.")
            .MaximumLength(100).WithMessage("Họ và tên tối đa 100 ký tự.");

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Số điện thoại không được để trống.")
            .Matches(@"^(0|\+84)[0-9]{9,10}$")
            .WithMessage("Số điện thoại không đúng định dạng Việt Nam (VD: 0909123456).");

        RuleFor(x => x.Email)
            .EmailAddress().WithMessage("Địa chỉ email không hợp lệ.")
            .MaximumLength(100).WithMessage("Địa chỉ email tối đa 100 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Email));

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Mật khẩu không được để trống.")
            .MinimumLength(6).WithMessage("Mật khẩu phải có ít nhất 6 ký tự.");
    }
}

internal class RegisterGuestAccountCommandHandler
    : IRequestHandler<RegisterGuestAccountCommand, GuestAuthResultDto>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;

    public RegisterGuestAccountCommandHandler(
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
    }

    public async Task<GuestAuthResultDto> Handle(
        RegisterGuestAccountCommand request,
        CancellationToken cancellationToken)
    {
        var existingGuest = await _unitOfWork.Guests.GetByPhoneAsync(request.Phone, cancellationToken);
        string passwordHash = _passwordHasher.HashPassword(request.Password);

        if (existingGuest is not null)
        {
            if (existingGuest.HasAccount)
            {
                throw new DomainException("Số điện thoại này đã có tài khoản thành viên. Vui lòng đăng nhập.");
            }

            if (existingGuest.IsVip)
            {
                throw new DomainException(
                    "Hồ sơ khách hàng VIP này cần được Lễ tân xác minh trước khi kích hoạt tài khoản thành viên trực tuyến.");
            }

            string? normalizedEmail = string.IsNullOrWhiteSpace(request.Email)
                ? null
                : request.Email.Trim().ToLowerInvariant();

            if (!string.IsNullOrWhiteSpace(existingGuest.Email))
            {
                if (!string.Equals(existingGuest.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase))
                {
                    throw new DomainException(
                        "Số điện thoại này đã có hồ sơ lưu trú với email đã đăng ký trước đó. Vui lòng nhập đúng email đã đăng ký hoặc liên hệ Lễ tân để kích hoạt tài khoản.");
                }
            }
            else if (!string.Equals(existingGuest.FullName.Trim(), request.FullName.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                throw new DomainException(
                    "Thông tin họ tên chưa khớp với hồ sơ đặt phòng của số điện thoại này. Vui lòng nhập đúng họ tên đã đặt phòng hoặc liên hệ Lễ tân.");
            }

            existingGuest.SyncContactFromBooking(existingGuest.FullName, normalizedEmail);
            existingGuest.SetPassword(passwordHash);
            _unitOfWork.Guests.Update(existingGuest);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new GuestAuthResultDto(
                existingGuest.Id,
                existingGuest.FullName,
                existingGuest.Phone,
                existingGuest.Email,
                existingGuest.IsVip,
                _jwtTokenGenerator.GenerateGuestToken(existingGuest));
        }

        var guest = new Guest(
            fullName: request.FullName,
            phone: request.Phone,
            email: request.Email);
        guest.SetPassword(passwordHash);

        await _unitOfWork.Guests.AddAsync(guest, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new GuestAuthResultDto(
            guest.Id,
            guest.FullName,
            guest.Phone,
            guest.Email,
            guest.IsVip,
            _jwtTokenGenerator.GenerateGuestToken(guest));
    }
}
