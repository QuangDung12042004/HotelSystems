using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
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
    private const string DeadLetterExchangeName = "asa_pms.pos.dlx";
    private const string DeadLetterQueueName = "pos_room_charges_dlq";
    private const string DeadLetterRoutingKey = "pos.order.charged.dead";
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<PosRoomChargeConsumer> _logger;

    private IConnection? _connection;
    private IModel? _channel;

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
            DispatchConsumersAsync = true
        };

        _connection = factory.CreateConnection("ASA_PMS_Hotel_Consumer");
        _channel = _connection.CreateModel();

        _channel.ExchangeDeclare(ExchangeName, ExchangeType.Direct, durable: true, autoDelete: false);
        _channel.QueueDeclare(QueueName, durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(QueueName, ExchangeName, RoutingKey);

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

        try
        {
            var evt = JsonSerializer.Deserialize<PosOrderChargedEvent>(rawJson, JsonOptions);
            if (evt is null)
            {
                _logger.LogWarning("Gói tin POS không hợp lệ, chuyển sang DLQ: {Json}", rawJson);
                PublishToDeadLetterQueue(ea, "InvalidNullPayload");
                _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
                return;
            }

            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<HotelDbContext>();

            // 1. Kiểm tra Idempotency (chống cộng trùng tiền)
            bool alreadyProcessed = await db.ProcessedMessages
                .AnyAsync(m => m.EventId == evt.EventId || m.OrderId == evt.OrderId);

            if (alreadyProcessed)
            {
                _logger.LogWarning("Đơn POS {OrderCode} (EventId={EventId}) đã được xử lý trước đó. Bỏ qua.",
                    evt.OrderCode, evt.EventId);
                _channel!.BasicAck(ea.DeliveryTag, multiple: false);
                return;
            }

            // 2. Mở Transaction cộng tiền vào Booking + ghi vết ProcessedMessages nguyên tử
            await using var tx = await db.Database.BeginTransactionAsync();

            var booking = await db.Bookings.FirstOrDefaultAsync(b => b.Id == evt.BookingId);
            if (booking is null)
            {
                _logger.LogWarning("Không tìm thấy Booking {BookingId} cho đơn POS {OrderCode}.",
                    evt.BookingId, evt.OrderCode);
                PublishToDeadLetterQueue(ea, $"BookingNotFound:{evt.BookingId}");
                _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
                return;
            }

            booking.AddPosCharge(evt.TotalAmount);
            db.ProcessedMessages.Add(new ProcessedMessage(
                evt.EventId, evt.OrderId, evt.OrderCode, evt.BookingId, evt.TotalAmount));

            await db.SaveChangesAsync();
            await tx.CommitAsync();

            // 3. Xác nhận ACK chỉ sau khi DB đã Commit thành công
            _channel!.BasicAck(ea.DeliveryTag, multiple: false);
            _logger.LogInformation(
                "Đã cộng {Amount}đ từ đơn {OrderCode} vào Booking {BookingCode} (Tổng mới: {Total}đ).",
                evt.TotalAmount, evt.OrderCode, booking.BookingCode, booking.TotalAmount);
        }
        catch (JsonException jsonEx)
        {
            _logger.LogWarning(jsonEx, "JSON thông điệp POS sai định dạng, chuyển sang DLQ.");
            PublishToDeadLetterQueue(ea, $"MalformedJson:{jsonEx.Message}");
            _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
        }
        catch (DomainException domainEx)
        {
            // Lỗi nghiệp vụ (VD: khách đã Check-out) -> chuyển DLQ, không requeue vô hạn
            _logger.LogWarning("Từ chối cộng phí POS: {Message}", domainEx.Message);
            PublishToDeadLetterQueue(ea, $"DomainRejected:{domainEx.Message}");
            _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: false);
        }
        catch (Exception ex)
        {
            // Lỗi hạ tầng / xung đột RowVersion tạm thời -> requeue để RabbitMQ thử lại
            _logger.LogError(ex, "Lỗi tạm thời khi xử lý message POS, trả lại hàng đợi.");
            _channel!.BasicNack(ea.DeliveryTag, multiple: false, requeue: true);
        }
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

    public override void Dispose()
    {
        _channel?.Close();
        _channel?.Dispose();
        _connection?.Close();
        _connection?.Dispose();
        base.Dispose();
    }
}