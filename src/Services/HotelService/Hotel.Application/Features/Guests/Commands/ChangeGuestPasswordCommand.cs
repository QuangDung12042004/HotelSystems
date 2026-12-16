using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Commands;

public record ChangeGuestPasswordCommand(
    Guid GuestId,
    string CurrentPassword,
    string NewPassword) : IRequest;

public class ChangeGuestPasswordCommandValidator : AbstractValidator<ChangeGuestPasswordCommand>
{
    public ChangeGuestPasswordCommandValidator()
    {
        RuleFor(x => x.GuestId)
            .NotEmpty().WithMessage("Mã tài khoản khách hàng không hợp lệ.");

        RuleFor(x => x.CurrentPassword)
            .NotEmpty().WithMessage("Mật khẩu hiện tại không được để trống.");

        RuleFor(x => x.NewPassword)
            .NotEmpty().WithMessage("Mật khẩu mới không được để trống.")
            .MinimumLength(6).WithMessage("Mật khẩu mới phải có ít nhất 6 ký tự.")
            .NotEqual(x => x.CurrentPassword).WithMessage("Mật khẩu mới phải khác mật khẩu hiện tại.");
    }
}

internal class ChangeGuestPasswordCommandHandler : IRequestHandler<ChangeGuestPasswordCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;

    public ChangeGuestPasswordCommandHandler(
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
    }

    public async Task Handle(ChangeGuestPasswordCommand request, CancellationToken cancellationToken)
    {
        var guest = await _unitOfWork.Guests.GetByIdAsync(request.GuestId, cancellationToken)
            ?? throw new KeyNotFoundException("Không tìm thấy tài khoản khách hàng.");

        if (!guest.HasAccount || string.IsNullOrWhiteSpace(guest.PasswordHash))
        {
            throw new DomainException("Tài khoản khách hàng chưa được kích hoạt mật khẩu.");
        }

        if (!_passwordHasher.VerifyPassword(request.CurrentPassword, guest.PasswordHash))
        {
            throw new DomainException("Mật khẩu hiện tại không chính xác.");
        }

        guest.SetPassword(_passwordHasher.HashPassword(request.NewPassword));
        _unitOfWork.Guests.Update(guest);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
