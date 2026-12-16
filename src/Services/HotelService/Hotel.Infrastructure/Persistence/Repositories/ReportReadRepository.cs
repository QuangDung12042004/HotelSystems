using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class ReportReadRepository : IReportReadRepository
{
    private readonly HotelDbContext _context;
    private readonly IClock _clock;

    public ReportReadRepository(HotelDbContext context, IClock clock)
    {
        _context = context;
        _clock = clock;
    }

    public async Task<RevenueReportDto> GetRevenueReportAsync(
        DateTime fromDate, DateTime toDate, CancellationToken ct = default)
    {
        // Chuyển khoảng ngày theo múi giờ khách sạn (IClock) sang UTC để không lệch ngày
        TimeSpan offset = _clock.HotelUtcOffset;
        DateTime fromUtc = DateTime.SpecifyKind(fromDate.Date - offset, DateTimeKind.Utc);
        DateTime toUtcExclusive = DateTime.SpecifyKind(toDate.Date.AddDays(1) - offset, DateTimeKind.Utc);

        // 1. Hóa đơn đã chốt thanh toán (CheckedOut) trong kỳ — LEFT JOIN với Rooms/RoomTypes IgnoreQueryFilters()
        // để xóa mềm phòng không làm biến mất doanh thu lịch sử
        var settledBookings = await (
            from b in _context.Bookings.AsNoTracking()
            join r in _context.Rooms.IgnoreQueryFilters().AsNoTracking() on b.RoomId equals r.Id into roomJoin
            from r in roomJoin.DefaultIfEmpty()
            join rt in _context.RoomTypes.IgnoreQueryFilters().AsNoTracking()
                on (r != null ? r.RoomTypeId : Guid.Empty) equals rt.Id into roomTypeJoin
            from rt in roomTypeJoin.DefaultIfEmpty()
            where b.Status == BookingStatus.CheckedOut
               && (b.CheckedOutAtUtc ?? b.UpdateAt ?? b.CreatedAt) >= fromUtc
               && (b.CheckedOutAtUtc ?? b.UpdateAt ?? b.CreatedAt) < toUtcExclusive
            orderby (b.CheckedOutAtUtc ?? b.UpdateAt ?? b.CreatedAt) descending
            select new
            {
                b.Id,
                b.BookingCode,
                RoomNumber = r != null ? r.RoomNumber : string.Empty,
                RoomTypeName = rt != null ? rt.Name : string.Empty,
                b.GuestName,
                b.GuestPhone,
                b.CheckInDate,
                b.CheckOutDate,
                SettledUtc = b.CheckedOutAtUtc ?? b.UpdateAt ?? b.CreatedAt,
                b.PosCharges,
                b.TotalAmount,
                b.PaidAmount
            })
            .ToListAsync(ct);

        // 2. Thống kê toàn bộ đơn phát sinh trong kỳ
        var periodBookings = await _context.Bookings
            .AsNoTracking()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtcExclusive)
            .Select(b => new { b.Status, b.TotalAmount })
            .ToListAsync(ct);

        // 3. Dòng tiền thực thu trong kỳ (Verified non-refund payments trừ Verified refunds)
        var verifiedPaymentsInPeriod = await _context.Payments
            .AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Verified
                && p.PaidAtUtc >= fromUtc
                && p.PaidAtUtc < toUtcExclusive)
            .Select(p => new { p.Type, p.Amount })
            .ToListAsync(ct);

        decimal actualCollectedRevenue = verifiedPaymentsInPeriod.Sum(p =>
            p.Type == PaymentType.Refund ? -p.Amount : p.Amount);

        // 4. Khoản cọc giữ lại từ các đơn Cancelled / NoShow trong kỳ
        decimal retainedCancellationRevenue = await _context.Bookings
            .AsNoTracking()
            .Where(b => (b.Status == BookingStatus.Cancelled || b.Status == BookingStatus.NoShow)
                && b.PaidAmount > 0m
                && (b.CancelledAtUtc ?? b.UpdateAt ?? b.CreatedAt) >= fromUtc
                && (b.CancelledAtUtc ?? b.UpdateAt ?? b.CreatedAt) < toUtcExclusive)
            .SumAsync(b => b.PaidAmount, ct);

        decimal totalPos = settledBookings.Sum(b => b.PosCharges);
        decimal grandTotal = settledBookings.Sum(b => b.TotalAmount);
        decimal totalRoom = grandTotal - totalPos;
        decimal outstandingReceivable = settledBookings.Sum(b => Math.Max(0m, b.TotalAmount - b.PaidAmount));

        decimal pendingRevenue = periodBookings
            .Where(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn)
            .Sum(b => b.TotalAmount);

        var daily = settledBookings
            .GroupBy(b => (b.SettledUtc + offset).Date)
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
            .Select(b => new InvoiceSummaryDto(
                b.Id,
                b.BookingCode,
                b.RoomNumber,
                b.RoomTypeName,
                b.GuestName,
                b.GuestPhone,
                b.CheckInDate,
                b.CheckOutDate,
                b.SettledUtc,
                (b.SettledUtc + offset).ToString("yyyy-MM-dd"),
                b.TotalAmount - b.PosCharges,
                b.PosCharges,
                b.TotalAmount))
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
            invoices,
            periodBookings.Count(b => b.Status == BookingStatus.NoShow),
            actualCollectedRevenue,
            outstandingReceivable,
            retainedCancellationRevenue);
    }
}
