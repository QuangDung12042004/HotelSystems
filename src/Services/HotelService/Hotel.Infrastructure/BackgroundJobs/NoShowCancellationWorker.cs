using Hotel.Application.Features.Bookings.Commands;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hotel.Infrastructure.BackgroundJobs;

/// <summary>
/// Định kỳ kích hoạt CancelExpiredNoShowBookingsCommand để tự động chuyển sang NoShow
/// các đơn Pending/Confirmed quá hạn giữ phòng mà chưa cọc hoặc chưa có giao dịch cọc chờ xác minh.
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
            var sender = scope.ServiceProvider.GetRequiredService<ISender>();
            int cancelledCount = await sender.Send(new CancelExpiredNoShowBookingsCommand(), ct);
            if (cancelledCount > 0)
            {
                _logger.LogInformation("NoShowCancellationWorker đã xử lý {Count} đơn quá hạn giữ phòng.", cancelledCount);
            }
        }
        catch (OperationCanceledException)
        {
            // App shutting down
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi khi kiểm tra tự chuyển No-show đơn quá hạn nhận phòng.");
        }
    }
}
