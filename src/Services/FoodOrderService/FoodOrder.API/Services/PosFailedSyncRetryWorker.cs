using FoodOrder.API.Data;
using FoodOrder.API.Entities;
using FoodOrder.API.Messaging;
using Microsoft.EntityFrameworkCore;

namespace FoodOrder.API.Services;

/// <summary>
/// Tự động thử đồng bộ lại các đơn POS treo vào phòng bị trạng thái PublishFailed
/// mỗi 60 giây để tự phục hồi ngay khi RabbitMQ trực tuyến trở lại.
/// </summary>
public sealed class PosFailedSyncRetryWorker : BackgroundService
{
    private static readonly TimeSpan InitialDelay = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(60);
    private const int BatchSize = 20;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IRabbitMqProducer _rabbitMqProducer;
    private readonly ILogger<PosFailedSyncRetryWorker> _logger;

    public PosFailedSyncRetryWorker(
        IServiceScopeFactory scopeFactory,
        IRabbitMqProducer rabbitMqProducer,
        ILogger<PosFailedSyncRetryWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _rabbitMqProducer = rabbitMqProducer;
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

        await RetryPendingOrdersAsync(stoppingToken);

        using var timer = new PeriodicTimer(PollInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RetryPendingOrdersAsync(stoppingToken);
        }
    }

    private async Task RetryPendingOrdersAsync(CancellationToken ct)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<PosDbContext>();

            var failedOrders = await db.PosOrders
                .Where(o =>
                    o.Status != PosOrderStatus.Cancelled &&
                    o.PaymentMethod == PosPaymentMethod.ChargeToRoom &&
                    o.BookingId.HasValue &&
                    o.SyncStatus == OrderSyncStatus.PublishFailed)
                .OrderBy(o => o.CreatedAt)
                .Take(BatchSize)
                .ToListAsync(ct);

            if (failedOrders.Count == 0)
            {
                return;
            }

            int recoveredCount = 0;
            foreach (var order in failedOrders)
            {
                if (ct.IsCancellationRequested)
                {
                    break;
                }

                var chargeEvent = new PosOrderChargedEvent(
                    EventId: Guid.NewGuid(),
                    OrderId: order.Id,
                    OrderCode: order.OrderCode,
                    BookingId: order.BookingId!.Value,
                    RoomNumber: order.RoomNumber,
                    TotalAmount: order.TotalAmount,
                    OccurredAtUtc: DateTime.UtcNow);

                try
                {
                    _rabbitMqProducer.PublishRoomCharge(chargeEvent);
                    order.MarkAsPublished();
                    recoveredCount++;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(
                        ex,
                        "PosFailedSyncRetryWorker chưa thể kết nối RabbitMQ cho đơn {OrderCode}. Sẽ thử lại ở chu kỳ tiếp theo.",
                        order.OrderCode);
                    break;
                }
            }

            if (recoveredCount > 0)
            {
                await db.SaveChangesAsync(ct);
                _logger.LogInformation(
                    "PosFailedSyncRetryWorker đã tự động đồng bộ lại thành công {Recovered}/{Total} đơn POS treo phòng.",
                    recoveredCount,
                    failedOrders.Count);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Application shutting down
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi nền trong PosFailedSyncRetryWorker khi quét các đơn POS đồng bộ lỗi.");
        }
    }
}
