using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using MediatR;

namespace Hotel.Application.Features.Reports.Queries;

public record GetRevenueReportQuery(DateTime? FromDate, DateTime? ToDate) : IRequest<RevenueReportDto>;

public class GetRevenueReportQueryHandler : IRequestHandler<GetRevenueReportQuery, RevenueReportDto>
{
    private readonly IReportReadRepository _reportReadRepository;

    public GetRevenueReportQueryHandler(IReportReadRepository reportReadRepository)
        => _reportReadRepository = reportReadRepository;

    public async Task<RevenueReportDto> Handle(GetRevenueReportQuery request, CancellationToken ct)
    {
        DateTime vnToday = DateTime.UtcNow.AddHours(7).Date;
        DateTime to = (request.ToDate ?? vnToday).Date;
        DateTime from = (request.FromDate ?? to.AddDays(-29)).Date;
        if (from > to) (from, to) = (to, from);

        return await _reportReadRepository.GetRevenueReportAsync(from, to, ct);
    }
}