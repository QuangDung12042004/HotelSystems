using FluentValidation;
using Hotel.Application.Common.Interfaces;

namespace Hotel.Application.Features.Bookings.Commands;

public class CreateBookingCommandValidator : AbstractValidator<CreateBookingCommand>
{
    public CreateBookingCommandValidator(IClock clock)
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

        RuleFor(x => x.GuestEmail)
            .EmailAddress().WithMessage("Địa chỉ email không hợp lệ.")
            .MaximumLength(100).WithMessage("Địa chỉ email tối đa 100 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.GuestEmail));

        RuleFor(x => x.Adults)
            .GreaterThanOrEqualTo(1).WithMessage("Số lượng người lớn phải ít nhất là 1.")
            .LessThanOrEqualTo(20).WithMessage("Số lượng người lớn tối đa là 20.");

        RuleFor(x => x.Children)
            .GreaterThanOrEqualTo(0).WithMessage("Số lượng trẻ em không được nhỏ hơn 0.")
            .LessThanOrEqualTo(20).WithMessage("Số lượng trẻ em tối đa là 20.");

        RuleFor(x => x.SpecialRequests)
            .MaximumLength(500).WithMessage("Yêu cầu đặc biệt tối đa 500 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.SpecialRequests));

        RuleFor(x => x.PromoCode)
            .MaximumLength(32).WithMessage("Mã giảm giá tối đa 32 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.PromoCode));

        RuleFor(x => x.CheckInDate)
            .Must(date => date.Date >= clock.HotelToday)
            .WithMessage("Ngày nhận phòng không được nhỏ hơn ngày hiện tại.");

        RuleFor(x => x.CheckOutDate)
            .Must((cmd, checkOut) => checkOut.Date > cmd.CheckInDate.Date)
            .WithMessage("Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm.");
    }
}
