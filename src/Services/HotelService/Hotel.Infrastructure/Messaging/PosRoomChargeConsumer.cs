using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Exceptions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using System.Text;
using System.Text.Json;

namespace Hotel.Infrastructure.Messaging;

public class PosRoomChargeConsumer : BackgroundService
{
    private const string ExchangeName = "asa_pms.pos.exchange";
    private const string QueueName = "pos_room_charges_queue";
    private const string RoutingKey = "pos.order.charged";
    private const string RefundRoutingKey = "pos.order.cancelled";
    private const string DeadLetterExchangeName = "asa_pms.pos.dlx";
    private const string DeadLetterQueueName = "pos_room_charges_dlq";
    private const string DeadLetterRoutingKey = "pos.order.charged.dead";
    private static readonly TimeSpan[] RetryDelays =
    [
        TimeSpan.FromMilliseconds(500),
        TimeSpan.FromSeconds(1),
        TimeSpan.FromSeconds(2)
    ];
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<PosRoomChargeConsumer> _logger;

    private IConnection? _connection;
    private IModel? _channel;
    private CancellationToken _stoppingToken;

    public PosRoomChargeConsumer(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<PosRoomChargeConsumer> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _stoppingToken = stoppingToken;

        // Vòng lặp retry nhẹ để Hotel.API vẫn khởi động được nếu RabbitMQ chưa bật kịp
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                ConnectAndConsume();
                await Task.Delay(Timeout.Infinite, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                CloseResources();
                _logger.LogWarning(ex, "Chưa kết nối được RabbitMQ, thử lại sau 5 giây...");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }

    private void ConnectAndConsume()
    {
        var factory = new ConnectionFactory
        {
            HostName = _configuration["RabbitMq:HostName"] ?? "localhost",
            Port = int.Parse(_configuration["RabbitMq:Port"] ?? "5672"),
            UserName = _configuration["RabbitMq:UserName"] ?? "guest",
            Password = _configuration["RabbitMq:Password"] ?? "guest",
            AutomaticRecoveryEnabled = true,
            NetworkRecoveryInterval = TimeSpan.FromSeconds(5),
            DispatchConsumersAsync = true
        };

        _connection = factory.CreateConnection("ASA_PMS_Hotel_Consumer");
        _channel = _connection.CreateModel();

        _channel.ExchangeDeclare(ExchangeName, ExchangeType.Direct, durable: true, autoDelete: false);
        _channel.QueueDeclare(QueueName, durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(QueueName, ExchangeName, RoutingKey);
        _channel.QueueBind(QueueName, ExchangeName, RefundRoutingKey);

        _channel.ExchangeDeclare(DeadLetterExchangeName, ExchangeType.Direct, durable: true, autoDelete: false);
        _channel.QueueDeclare(DeadLetterQueueName, durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(DeadLetterQueueName, DeadLetterExchangeName, DeadLetterRoutingKey);

        _channel.BasicQos(prefetchSize: 0, prefetchCount: 1, global: false);

        var consumer = new AsyncEventingBasicConsumer(_channel);
        consumer.Received += HandleMessageAsync;

        _channel.BasicConsume(queue: QueueName, autoAck: false, consumer: consumer);
        _logger.LogInformation("HotelService đã lắng nghe hàng đợi RabbitMQ: {QueueName}", QueueName);
    }

    private async Task HandleMessageAsync(object sender, BasicDeliverEventArgs ea)
    {
        string rawJson = Encoding.UTF8.GetString(ea.Body.ToArray());
        bool isRefundMessage = string.Equals(ea.RoutingKey, RefundRoutingKey, StringComparison.OrdinalIgnoreCase);

        PosOrderChargedEvent? chargeEvt = null;
        PosOrderCancelledEvent? cancelEvt = null;

        try
        {
            if (isRefundMessage)
            {
                cancelEvt = JsonSerializer.Deserialize<PosOrderCancelledEvent>(rawJson, JsonOptions);
            }
            else
            {
                chargeEvt = JsonSerializer.Deserialize<PosOrderChargedEvent>(rawJson, JsonOptions);
            }
        }
        catch (JsonException jsonEx)
        {
            _logger.LogWarning(jsonEx, "JSON thông điệp POS sai định dạng, chuyển sang DLQ.");
            PublishToDeadLetterQueue(ea, $"MalformedJson:{jsonEx.Message}");
            _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
            return;
        }

        if ((!isRefundMessage && chargeEvt is null) || (isRefundMessage && cancelEvt is null))
        {
            _logger.LogWarning("Gói tin POS không hợp lệ, chuyển sang DLQ: {Json}", rawJson);
            PublishToDeadLetterQueue(ea, "InvalidNullPayload");
            _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
            return;
        }

        string orderCode = isRefundMessage ? cancelEvt!.OrderCode : chargeEvt!.OrderCode;
        Guid eventId = isRefundMessage ? cancelEvt!.EventId : chargeEvt!.EventId;

        Exception? lastTransientEx = null;
        int maxAttempts = RetryDelays.Length + 1;

        for (int attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var syncService = scope.ServiceProvider.GetRequiredService<IPosChargeSyncService>();

                PosChargeSyncResult result = isRefundMessage
                    ? await syncService.RefundPosRoomChargeAsync(
                        new PosRefundSyncInput(
                            cancelEvt!.EventId,
                            cancelEvt.OrderId,
                            cancelEvt.OrderCode,
                            cancelEvt.BookingId,
                            cancelEvt.RoomNumber,
                            cancelEvt.RefundAmount,
                            cancelEvt.Reason,
                            cancelEvt.OccurredAtUtc),
                        _stoppingToken)
                    : await syncService.ApplyPosRoomChargeAsync(
                        new PosChargeSyncInput(
                            chargeEvt!.EventId,
                            chargeEvt.OrderId,
                            chargeEvt.OrderCode,
                            chargeEvt.BookingId,
                            chargeEvt.RoomNumber,
                            chargeEvt.TotalAmount,
                            chargeEvt.OccurredAtUtc),
                        _stoppingToken);

                _channel!.BasicAck(ea.DeliveryTag, multiple: false);

                if (result.AlreadyProcessed)
                {
                    _logger.LogWarning("Thông điệp POS {OrderCode} (EventId={EventId}) đã được xử lý trước đó. Bỏ qua.",
                        orderCode, eventId);
                }
                else if (isRefundMessage)
                {
                    _logger.LogInformation(
                        "Đã hoàn -{Amount}đ từ hủy đơn {OrderCode} vào Booking {BookingCode} (Tổng mới: {Total}đ).",
                        cancelEvt!.RefundAmount, orderCode, result.BookingCode, result.NewTotalAmount);
                }
                else
                {
                    _logger.LogInformation(
                        "Đã cộng {Amount}đ từ đơn {OrderCode} vào Booking {BookingCode} (Tổng mới: {Total}đ).",
                        chargeEvt!.TotalAmount, orderCode, result.BookingCode, result.NewTotalAmount);
                }
                return;
            }
            catch (DomainException domainEx)
            {
                // Lỗi nghiệp vụ (VD: khách đã Check-out) -> chuyển thẳng DLQ, không retry
                _logger.LogWarning("Từ chối đồng bộ POS ({RoutingKey}): {Message}", ea.RoutingKey, domainEx.Message);
                PublishToDeadLetterQueue(ea, $"DomainRejected:{domainEx.Message}");
                _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
                return;
            }
            catch (OperationCanceledException) when (_stoppingToken.IsCancellationRequested)
            {
                _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: true);
                return;
            }
            catch (Exception ex)
            {
                lastTransientEx = ex;
                if (attempt < maxAttempts)
                {
                    TimeSpan delay = RetryDelays[attempt - 1];
                    _logger.LogWarning(
                        ex,
                        "Lỗi tạm thời khi xử lý message POS {OrderCode} (lần {Attempt}/{MaxAttempts}), đợi {DelayMs}ms trước khi thử lại.",
                        orderCode, attempt, maxAttempts, delay.TotalMilliseconds);
                    try
                    {
                        await Task.Delay(delay, _stoppingToken);
                    }
                    catch (OperationCanceledException)
                    {
                        _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: true);
                        return;
                    }
                }
            }
        }

        _logger.LogError(
            lastTransientEx,
            "Đã hết {MaxAttempts} lần thử lại cho message POS {OrderCode}, chuyển sang DLQ.",
            maxAttempts, orderCode);
        PublishToDeadLetterQueue(ea, $"TransientExhausted:{lastTransientEx?.Message}");
        _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
    }

    private void PublishToDeadLetterQueue(BasicDeliverEventArgs ea, string reason)
    {
        if (_channel is null || !_channel.IsOpen) return;

        var props = _channel.CreateBasicProperties();
        props.Persistent = true;
        props.ContentType = ea.BasicProperties?.ContentType ?? "application/json";
        props.Headers = new Dictionary<string, object>(StringComparer.Ordinal)
        {
            ["x-dlq-reason"] = reason,
            ["x-failed-at-utc"] = DateTime.UtcNow.ToString("O"),
            ["x-original-routing-key"] = ea.RoutingKey ?? RoutingKey
        };

        _channel.BasicPublish(
            exchange: DeadLetterExchangeName,
            routingKey: DeadLetterRoutingKey,
            basicProperties: props,
            body: ea.Body);

        _logger.LogWarning(
            "Đã chuyển message sang Dead-Letter Queue {DlqQueue}. Lý do: {Reason}",
            DeadLetterQueueName,
            reason);
    }

    private void CloseResources()
    {
        try { _channel?.Close(); } catch { }
        _channel?.Dispose();
        _channel = null;

        try { _connection?.Close(); } catch { }
        _connection?.Dispose();
        _connection = null;
    }

    public override void Dispose()
    {
        CloseResources();
        base.Dispose();
    }
}
