using FluentValidation;

namespace Hotel.Application.Features.Rooms.Commands;

public class CreateRoomTypeCommandValidator : AbstractValidator<CreateRoomTypeCommand>
{
    public CreateRoomTypeCommandValidator()
    {
        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("Mã hạng phòng không được để trống.")
            .MaximumLength(50).WithMessage("Mã hạng phòng tối đa 50 ký tự.");

        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Tên hạng phòng không được để trống.")
            .MaximumLength(100).WithMessage("Tên hạng phòng tối đa 100 ký tự.");

        RuleFor(x => x.MaxOccupancy)
            .GreaterThan(0).WithMessage("Sức chứa tối đa phải lớn hơn 0.")
            .LessThanOrEqualTo(50).WithMessage("Sức chứa tối đa không vượt quá 50.");

        RuleFor(x => x.DefaultPricePerNight)
            .GreaterThanOrEqualTo(0).WithMessage("Giá mặc định mỗi đêm không được nhỏ hơn 0.");
    }
}

public class UpdateRoomTypeCommandValidator : AbstractValidator<UpdateRoomTypeCommand>
{
    public UpdateRoomTypeCommandValidator()
    {
        RuleFor(x => x.RoomTypeId)
            .NotEmpty().WithMessage("Mã hạng phòng không được để trống.");

        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Tên hạng phòng không được để trống.")
            .MaximumLength(100).WithMessage("Tên hạng phòng tối đa 100 ký tự.");

        RuleFor(x => x.MaxOccupancy)
            .GreaterThan(0).WithMessage("Sức chứa tối đa phải lớn hơn 0.")
            .LessThanOrEqualTo(50).WithMessage("Sức chứa tối đa không vượt quá 50.");

        RuleFor(x => x.DefaultPricePerNight)
            .GreaterThanOrEqualTo(0).WithMessage("Giá mặc định mỗi đêm không được nhỏ hơn 0.");
    }
}

public class UpdateRoomCommandValidator : AbstractValidator<UpdateRoomCommand>
{
    public UpdateRoomCommandValidator()
    {
        RuleFor(x => x.RoomId)
            .NotEmpty().WithMessage("Mã phòng không được để trống.");

        RuleFor(x => x.RoomTypeId)
            .NotEmpty().WithMessage("Mã hạng phòng không được để trống.");

        RuleFor(x => x.Floor)
            .GreaterThan(0).WithMessage("Số tầng phải lớn hơn 0.");

        RuleFor(x => x.BasePricePerNight)
            .GreaterThanOrEqualTo(0).WithMessage("Giá cơ bản mỗi đêm không được nhỏ hơn 0.");
    }
}

public class DeleteRoomCommandValidator : AbstractValidator<DeleteRoomCommand>
{
    public DeleteRoomCommandValidator()
    {
        RuleFor(x => x.RoomId)
            .NotEmpty().WithMessage("Mã phòng không được để trống.");
    }
}

public class ToggleRoomMaintenanceCommandValidator : AbstractValidator<ToggleRoomMaintenanceCommand>
{
    public ToggleRoomMaintenanceCommandValidator()
    {
        RuleFor(x => x.RoomId)
            .NotEmpty().WithMessage("Mã phòng không được để trống.");
    }
}
