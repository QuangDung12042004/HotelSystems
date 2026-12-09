using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using MediatR;

namespace Hotel.Application.Features.Bookings.Queries;

public record GetBookingTimelineQuery(DateTime From, DateTime To)
    : IRequest<IReadOnlyList<BookingTimelineItemDto>>;

public class GetBookingTimelineQueryValidator : AbstractValidator<GetBookingTimelineQuery>
{
    public GetBookingTimelineQueryValidator()
    {
        RuleFor(x => x.To)
            .Must((q, to) => to.Date > q.From.Date)
            .WithMessage("Ngày kết thúc phải sau ngày bắt đầu ít nhất 1 ngày.");

        RuleFor(x => x)
            .Must(q => (q.To.Date - q.From.Date).TotalDays <= 60)
            .WithMessage("Khoảng thời gian xem lịch phòng tối đa là 60 ngày.");
    }
}

internal sealed class GetBookingTimelineQueryHandler
    : IRequestHandler<GetBookingTimelineQuery, IReadOnlyList<BookingTimelineItemDto>>
{
    private readonly IBookingReadRepository _bookingReadRepository;

    public GetBookingTimelineQueryHandler(IBookingReadRepository bookingReadRepository)
    {
        _bookingReadRepository = bookingReadRepository;
    }

    public Task<IReadOnlyList<BookingTimelineItemDto>> Handle(
        GetBookingTimelineQuery request,
        CancellationToken cancellationToken)
    {
        return _bookingReadRepository.GetTimelineAsync(request.From, request.To, cancellationToken);
    }
}
