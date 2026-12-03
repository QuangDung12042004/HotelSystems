using FluentValidation;

namespace Hotel.Application.Features.Users.Commands;

public class ToggleUserActiveCommandValidator : AbstractValidator<ToggleUserActiveCommand>
{
    public ToggleUserActiveCommandValidator()
    {
        RuleFor(x => x.TargetUserId)
            .NotEmpty().WithMessage("Mã nhân viên cần cập nhật không được để trống.");

        RuleFor(x => x.CurrentUserId)
            .NotEmpty().WithMessage("Mã người thực hiện không được để trống.");
    }
}

public class UpdateUserRoleCommandValidator : AbstractValidator<UpdateUserRoleCommand>
{
    public UpdateUserRoleCommandValidator()
    {
        RuleFor(x => x.TargetUserId)
            .NotEmpty().WithMessage("Mã nhân viên cần cập nhật không được để trống.");

        RuleFor(x => x.CurrentUserId)
            .NotEmpty().WithMessage("Mã người thực hiện không được để trống.");

        RuleFor(x => x.NewRole)
            .NotEmpty().WithMessage("Vai trò mới không được để trống.")
            .MaximumLength(30).WithMessage("Vai trò tối đa 30 ký tự.");
    }
}
