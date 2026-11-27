using Hotel.Application.DTOs;

namespace Hotel.Application.Common.Interfaces;

public interface IReportReadRepository
{
    Task<RevenueReportDto> GetRevenueReportAsync(
        DateTime fromDate, DateTime toDate, CancellationToken ct = default);
}