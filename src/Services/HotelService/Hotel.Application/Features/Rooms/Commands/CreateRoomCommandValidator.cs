using FluentValidation;

namespace Hotel.Application.Features.Rooms.Commands;

public class CreateRoomCommandValidator : AbstractValidator<CreateRoomCommand>
{
    public CreateRoomCommandValidator()
    {
        RuleFor(x => x.RoomNumber)
            .NotEmpty().WithMessage("Số phòng không được để trống.")
            .MaximumLength(10).WithMessage("Số phòng tối đa 10 ký tự.");

        RuleFor(x => x.Floor)
            .GreaterThan(0).WithMessage("Số tầng phải lớn hơn 0.")
            .LessThanOrEqualTo(100).WithMessage("Số tầng không hợp lệ.");

        RuleFor(x => x.RoomTypeId)
            .NotEmpty().WithMessage("Bắt buộc chọn Hạng phòng (RoomTypeId).");

        RuleFor(x => x.BasePricePerNight)
            .GreaterThanOrEqualTo(0).WithMessage("Giá phòng mỗi đêm không được âm.");
    }
}