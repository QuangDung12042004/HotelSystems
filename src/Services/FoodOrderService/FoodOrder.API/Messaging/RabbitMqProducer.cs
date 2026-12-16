using RabbitMQ.Client;
using System.Text;
using System.Text.Json;

namespace FoodOrder.API.Messaging;

public interface IRabbitMqProducer
{
    void PublishRoomCharge(PosOrderChargedEvent chargeEvent);
    void PublishRoomChargeRefund(PosOrderCancelledEvent cancelEvent);
}

public class RabbitMqProducer : IRabbitMqProducer, IDisposable
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<RabbitMqProducer> _logger;
    private readonly object _connectionLock = new();
    private IConnection? _connection;

    // Tên Exchange, Queue và RoutingKey phải khớp 100% với Consumer ở Hotel Service (Ngày 11)
    public const string ExchangeName = "asa_pms.pos.exchange";
    public const string QueueName = "pos_room_charges_queue";
    public const string RoutingKey = "pos.order.charged";
    public const string RefundRoutingKey = "pos.order.cancelled";

    public RabbitMqProducer(IConfiguration configuration, ILogger<RabbitMqProducer> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    private IConnection GetOrCreateConnection()
    {
        if (_connection is { IsOpen: true })
        {
            return _connection;
        }

        lock (_connectionLock)
        {
            if (_connection is { IsOpen: true })
            {
                return _connection;
            }

            var factory = new ConnectionFactory
            {
                HostName = _configuration["RabbitMq:HostName"] ?? "localhost",
                Port = int.Parse(_configuration["RabbitMq:Port"] ?? "5672"),
                UserName = _configuration["RabbitMq:UserName"] ?? "guest",
                Password = _configuration["RabbitMq:Password"] ?? "guest",
                AutomaticRecoveryEnabled = true,
                NetworkRecoveryInterval = TimeSpan.FromSeconds(5),
                RequestedConnectionTimeout = TimeSpan.FromSeconds(2),
                SocketReadTimeout = TimeSpan.FromSeconds(2),
                SocketWriteTimeout = TimeSpan.FromSeconds(2)
            };

            _connection = factory.CreateConnection("ASA_PMS_FoodOrder_Producer");
            return _connection;
        }
    }

    public void PublishRoomCharge(PosOrderChargedEvent chargeEvent)
    {
        var connection = GetOrCreateConnection();

        // Tạo Channel (IModel) mới theo từng lần bắn tin để đảm bảo an toàn đa luồng (Thread-Safe)
        using var channel = connection.CreateModel();

        // 1. Khai báo Direct Exchange bền vững
        channel.ExchangeDeclare(
            exchange: ExchangeName,
            type: ExchangeType.Direct,
            durable: true,
            autoDelete: false);

        // 2. Khai báo sẵn Queue & gắn Binding để không bị rơi mất tin nhắn kể cả khi Hotel Service đang tắt
        channel.QueueDeclare(
            queue: QueueName,
            durable: true,
            exclusive: false,
            autoDelete: false);

        channel.QueueBind(
            queue: QueueName,
            exchange: ExchangeName,
            routingKey: RoutingKey);

        // 3. Tuần tự hóa sự kiện thành mảng byte UTF-8
        string jsonPayload = JsonSerializer.Serialize(chargeEvent);
        byte[] body = Encoding.UTF8.GetBytes(jsonPayload);

        // 4. Bật Persistent = true để RabbitMQ ghi tin nhắn xuống ổ cứng
        var properties = channel.CreateBasicProperties();
        properties.Persistent = true;
        properties.ContentType = "application/json";
        properties.MessageId = chargeEvent.EventId.ToString();

        channel.BasicPublish(
            exchange: ExchangeName,
            routingKey: RoutingKey,
            basicProperties: properties,
            body: body);

        _logger.LogInformation(
            "Đã bắn sự kiện POS {OrderCode} (Số tiền: {Amount}đ) cho Booking {BookingId} lên RabbitMQ.",
            chargeEvent.OrderCode, chargeEvent.TotalAmount, chargeEvent.BookingId);
    }

    public void PublishRoomChargeRefund(PosOrderCancelledEvent cancelEvent)
    {
        var connection = GetOrCreateConnection();
        using var channel = connection.CreateModel();

        channel.ExchangeDeclare(
            exchange: ExchangeName,
            type: ExchangeType.Direct,
            durable: true,
            autoDelete: false);

        channel.QueueDeclare(
            queue: QueueName,
            durable: true,
            exclusive: false,
            autoDelete: false);

        channel.QueueBind(
            queue: QueueName,
            exchange: ExchangeName,
            routingKey: RefundRoutingKey);

        string jsonPayload = JsonSerializer.Serialize(cancelEvent);
        byte[] body = Encoding.UTF8.GetBytes(jsonPayload);

        var properties = channel.CreateBasicProperties();
        properties.Persistent = true;
        properties.ContentType = "application/json";
        properties.MessageId = cancelEvent.EventId.ToString();

        channel.BasicPublish(
            exchange: ExchangeName,
            routingKey: RefundRoutingKey,
            basicProperties: properties,
            body: body);

        _logger.LogInformation(
            "Đã bắn sự kiện hoàn hủy POS {OrderCode} (Hoàn: {Amount}đ) cho Booking {BookingId} lên RabbitMQ.",
            cancelEvent.OrderCode, cancelEvent.RefundAmount, cancelEvent.BookingId);
    }

    public void Dispose()
    {
        _connection?.Close();
        _connection?.Dispose();
    }
}