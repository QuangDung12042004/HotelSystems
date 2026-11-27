using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class ReportReadRepository : IReportReadRepository
{
    private readonly HotelDbContext _context;
    public ReportReadRepository(HotelDbContext context) => _context = context;

    public async Task<RevenueReportDto> GetRevenueReportAsync(
        DateTime fromDate, DateTime toDate, CancellationToken ct = default)
    {
        // Chuyển khoảng ngày theo giờ Việt Nam (UTC+7) sang UTC để không lệch ngày
        DateTime fromUtc = DateTime.SpecifyKind(fromDate.Date.AddHours(-7), DateTimeKind.Utc);
        DateTime toUtcExclusive = DateTime.SpecifyKind(toDate.Date.AddDays(1).AddHours(-7), DateTimeKind.Utc);

        // 1. Hóa đơn đã chốt thanh toán (CheckedOut) trong kỳ theo thời điểm chốt hóa đơn (UpdateAt ?? CreatedAt)
        var settledBookings = await _context.Bookings
            .AsNoTracking()
            .Include(b => b.Room)
                .ThenInclude(r => r!.RoomType)
            .Where(b => b.Status == BookingStatus.CheckedOut
                     && (b.UpdateAt ?? b.CreatedAt) >= fromUtc
                     && (b.UpdateAt ?? b.CreatedAt) < toUtcExclusive)
            .OrderByDescending(b => b.UpdateAt ?? b.CreatedAt)
            .ToListAsync(ct);

        // 2. Thống kê toàn bộ đơn phát sinh trong kỳ
        var periodBookings = await _context.Bookings
            .AsNoTracking()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtcExclusive)
            .Select(b => new { b.Status, b.TotalAmount })
            .ToListAsync(ct);

        decimal totalPos = settledBookings.Sum(b => b.PosCharges);
        decimal grandTotal = settledBookings.Sum(b => b.TotalAmount);
        decimal totalRoom = grandTotal - totalPos;

        decimal pendingRevenue = periodBookings
            .Where(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn)
            .Sum(b => b.TotalAmount);

        var daily = settledBookings
            .GroupBy(b => (b.UpdateAt ?? b.CreatedAt).AddHours(7).Date)
            .OrderBy(g => g.Key)
            .Select(g =>
            {
                decimal pos = g.Sum(x => x.PosCharges);
                decimal total = g.Sum(x => x.TotalAmount);
                return new DailyRevenueItemDto(
                    g.Key.ToString("yyyy-MM-dd"),
                    g.Count(),
                    total - pos,
                    pos,
                    total);
            })
            .ToList()
            .AsReadOnly();

        var invoices = settledBookings
            .Select(b =>
            {
                DateTime settledUtc = b.UpdateAt ?? b.CreatedAt;
                return new InvoiceSummaryDto(
                    b.Id,
                    b.BookingCode,
                    b.Room != null ? b.Room.RoomNumber : string.Empty,
                    b.Room != null && b.Room.RoomType != null ? b.Room.RoomType.Name : string.Empty,
                    b.GuestName,
                    b.GuestPhone,
                    b.CheckInDate,
                    b.CheckOutDate,
                    settledUtc,
                    settledUtc.AddHours(7).ToString("yyyy-MM-dd"),
                    b.TotalAmount - b.PosCharges,
                    b.PosCharges,
                    b.TotalAmount);
            })
            .ToList()
            .AsReadOnly();

        return new RevenueReportDto(
            fromDate.Date,
            toDate.Date,
            periodBookings.Count,
            periodBookings.Count(b => b.Status == BookingStatus.CheckedIn),
            settledBookings.Count,
            periodBookings.Count(b => b.Status == BookingStatus.Cancelled),
            settledBookings.Count,
            totalRoom,
            totalPos,
            grandTotal,
            pendingRevenue,
            daily,
            invoices);
    }
}
