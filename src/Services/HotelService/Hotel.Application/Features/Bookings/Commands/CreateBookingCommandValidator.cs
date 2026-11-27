using FluentValidation;

namespace Hotel.Application.Features.Bookings.Commands;

public class CreateBookingCommandValidator : AbstractValidator<CreateBookingCommand>
{
    public CreateBookingCommandValidator()
    {
        RuleFor(x => x.RoomId)
            .NotEmpty().WithMessage("Mã phòng (RoomId) không được để trống.");

        RuleFor(x => x.GuestName)
            .NotEmpty().WithMessage("Tên khách hàng không được để trống.")
            .MaximumLength(100).WithMessage("Tên khách hàng tối đa 100 ký tự.");

        RuleFor(x => x.GuestPhone)
            .NotEmpty().WithMessage("Số điện thoại không được để trống.")
            .Matches(@"^(0|\+84)[0-9]{9,10}$")
            .WithMessage("Số điện thoại không đúng định dạng Việt Nam (VD: 0909123456).");

        RuleFor(x => x.CheckInDate)
            .Must(date => date.Date >= DateTime.UtcNow.AddHours(7).Date)
            .WithMessage("Ngày nhận phòng không được nhỏ hơn ngày hiện tại.");

        RuleFor(x => x.CheckOutDate)
            .Must((cmd, checkOut) => checkOut.Date > cmd.CheckInDate.Date)
            .WithMessage("Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.");
    }
}