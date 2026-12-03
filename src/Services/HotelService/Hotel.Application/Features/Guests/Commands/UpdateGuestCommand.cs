using FluentValidation;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Guests.Commands;

public record UpdateGuestCommand(
    Guid Id,
    string FullName,
    string Phone,
    string? Email,
    IdentityType? IdentityType,
    string? IdentityNumber,
    string? Nationality,
    DateTime? DateOfBirth,
    bool IsVip,
    string? Notes) : IRequest;

public class UpdateGuestCommandValidator : AbstractValidator<UpdateGuestCommand>
{
    public UpdateGuestCommandValidator()
    {
        RuleFor(x => x.Id)
            .NotEmpty().WithMessage("Mã hồ sơ khách hàng không hợp lệ.");

        RuleFor(x => x.FullName)
            .NotEmpty().WithMessage("Họ tên khách hàng không được để trống.")
            .MaximumLength(100).WithMessage("Họ tên khách hàng tối đa 100 ký tự.");

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Số điện thoại không được để trống.")
            .Matches(@"^(0|\+84)[0-9]{9,10}$")
            .WithMessage("Số điện thoại không đúng định dạng Việt Nam (VD: 0909123456).");

        RuleFor(x => x.Email)
            .EmailAddress().WithMessage("Địa chỉ email không hợp lệ.")
            .MaximumLength(100).WithMessage("Địa chỉ email tối đa 100 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Email));

        RuleFor(x => x.IdentityNumber)
            .MaximumLength(50).WithMessage("Số CCCD/Hộ chiếu tối đa 50 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.IdentityNumber));

        RuleFor(x => x.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú khách hàng tối đa 1000 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Notes));
    }
}

internal class UpdateGuestCommandHandler : IRequestHandler<UpdateGuestCommand>
{
    private readonly IUnitOfWork _unitOfWork;

    public UpdateGuestCommandHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(UpdateGuestCommand request, CancellationToken cancellationToken)
    {
        var guest = await _unitOfWork.Guests.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new DomainException("Không tìm thấy hồ sơ khách hàng.");

        var existingByPhone = await _unitOfWork.Guests.GetByPhoneAsync(request.Phone, cancellationToken);
        if (existingByPhone is not null && existingByPhone.Id != guest.Id)
        {
            throw new DomainException(
                $"Số điện thoại '{Guest.NormalizePhone(request.Phone)}' đã thuộc về khách hàng khác ({existingByPhone.FullName}).");
        }

        if (!string.IsNullOrWhiteSpace(request.IdentityNumber))
        {
            var existingByDoc = await _unitOfWork.Guests.GetByIdentityNumberAsync(request.IdentityNumber, cancellationToken);
            if (existingByDoc is not null && existingByDoc.Id != guest.Id)
            {
                throw new DomainException(
                    $"Số giấy tờ '{request.IdentityNumber.Trim().ToUpperInvariant()}' đã thuộc về khách hàng khác ({existingByDoc.FullName}).");
            }
        }

        IdentityType? resolvedType = string.IsNullOrWhiteSpace(request.IdentityNumber)
            ? request.IdentityType
            : (request.IdentityType ?? IdentityType.Cccd);

        guest.UpdateProfile(
            request.FullName,
            request.Phone,
            request.Email,
            resolvedType,
            request.IdentityNumber,
            request.Nationality,
            request.DateOfBirth,
            request.IsVip,
            request.Notes);

        _unitOfWork.Guests.Update(guest);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
