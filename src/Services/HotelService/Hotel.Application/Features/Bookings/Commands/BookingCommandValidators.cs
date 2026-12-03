using FluentValidation;

namespace Hotel.Application.Features.Bookings.Commands;

public class CancelBookingCommandValidator : AbstractValidator<CancelBookingCommand>
{
    public CancelBookingCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");
    }
}

public class ExtendBookingHoldCommandValidator : AbstractValidator<ExtendBookingHoldCommand>
{
    public ExtendBookingHoldCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.Minutes)
            .InclusiveBetween(1, 60).WithMessage("Thời gian gia hạn mỗi lần phải từ 1 đến 60 phút.");

        RuleFor(x => x.Note)
            .MaximumLength(250).WithMessage("Ghi chú giữ phòng tối đa 250 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.Note));
    }
}
