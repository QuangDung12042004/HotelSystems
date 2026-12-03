using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using MediatR;

namespace Hotel.Application.Features.Reports.Queries;

public record GetRevenueReportQuery(DateTime? FromDate, DateTime? ToDate) : IRequest<RevenueReportDto>;

public class GetRevenueReportQueryHandler : IRequestHandler<GetRevenueReportQuery, RevenueReportDto>
{
    private readonly IReportReadRepository _reportReadRepository;
    private readonly IClock _clock;

    public GetRevenueReportQueryHandler(IReportReadRepository reportReadRepository, IClock clock)
    {
        _reportReadRepository = reportReadRepository;
        _clock = clock;
    }

    public async Task<RevenueReportDto> Handle(GetRevenueReportQuery request, CancellationToken ct)
    {
        DateTime vnToday = _clock.HotelToday;
        DateTime to = (request.ToDate ?? vnToday).Date;
        DateTime from = (request.FromDate ?? to.AddDays(-29)).Date;
        if (from > to) (from, to) = (to, from);

        return await _reportReadRepository.GetRevenueReportAsync(from, to, ct);
    }
}