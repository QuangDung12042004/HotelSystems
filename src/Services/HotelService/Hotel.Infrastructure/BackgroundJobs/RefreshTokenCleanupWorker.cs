using Hotel.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hotel.Infrastructure.BackgroundJobs;

/// <summary>
/// Định kỳ dọn dẹp các RefreshToken đã hết hạn hoặc đã thu hồi quá 30 ngày để bảng RefreshTokens không phình to vô hạn.
/// Tuyệt đối không xóa ProcessedWebhooks hay ProcessedMessages vì đó là sổ cái chống xử lý trùng lặp vĩnh viễn.
/// </summary>
public sealed class RefreshTokenCleanupWorker : BackgroundService
{
    private static readonly TimeSpan InitialDelay = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan CleanupInterval = TimeSpan.FromHours(6);
    private const int RetentionDays = 30;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RefreshTokenCleanupWorker> _logger;

    public RefreshTokenCleanupWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<RefreshTokenCleanupWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(InitialDelay, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        await CleanupExpiredTokensAsync(stoppingToken);

        using var timer = new PeriodicTimer(CleanupInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await CleanupExpiredTokensAsync(stoppingToken);
        }
    }

    private async Task CleanupExpiredTokensAsync(CancellationToken ct)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<HotelDbContext>();
            DateTime cutoffUtc = DateTime.UtcNow.AddDays(-RetentionDays);

            int deletedCount = await db.RefreshTokens
                .IgnoreQueryFilters()
                .Where(t =>
                    t.ExpiresAtUtc < cutoffUtc ||
                    (t.RevokedAtUtc != null && t.RevokedAtUtc < cutoffUtc))
                .ExecuteDeleteAsync(ct);

            if (deletedCount > 0)
            {
                _logger.LogInformation(
                    "RefreshTokenCleanupWorker đã dọn dẹp {Count} RefreshToken hết hạn/thu hồi quá {Days} ngày.",
                    deletedCount,
                    RetentionDays);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Application shutting down
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi nền trong RefreshTokenCleanupWorker khi dọn RefreshToken cũ.");
        }
    }
}
