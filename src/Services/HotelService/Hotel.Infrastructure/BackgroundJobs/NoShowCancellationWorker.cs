using Hotel.Domain.Enums;
using Hotel.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hotel.Infrastructure.BackgroundJobs;

/// <summary>
/// Tự động hủy các đơn đặt phòng (Confirmed) quá hạn nhận phòng 3 tiếng (bao gồm thời gian gia hạn nếu có).
/// </summary>
public class NoShowCancellationWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<NoShowCancellationWorker> _logger;

    public NoShowCancellationWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<NoShowCancellationWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        await CancelExpiredBookingsAsync(stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await CancelExpiredBookingsAsync(stoppingToken);
        }
    }

    private async Task CancelExpiredBookingsAsync(CancellationToken ct)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<HotelDbContext>();
            DateTime nowUtc = DateTime.UtcNow;

            var expired = await db.Bookings
                .Where(b => b.Status == BookingStatus.Confirmed && b.CheckInDeadlineUtc <= nowUtc)
                .ToListAsync(ct);

            if (expired.Count == 0) return;

            foreach (var booking in expired)
            {
                booking.CancelAsNoShow();
                _logger.LogInformation(
                    "Đã tự động hủy đơn quá hạn nhận phòng (No-show): {BookingCode} (Hạn: {Deadline:yyyy-MM-dd HH:mm} UTC).",
                    booking.BookingCode, booking.CheckInDeadlineUtc);
            }

            await db.SaveChangesAsync(ct);
        }
        catch (OperationCanceledException)
        {
            // App shutting down
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi khi kiểm tra tự hủy đơn quá hạn nhận phòng (No-show).");
        }
    }
}
