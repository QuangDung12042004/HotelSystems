namespace Hotel.Infrastructure.Persistence.Inbox;

public class ProcessedMessage
{
    public Guid EventId { get; private set; }
    public Guid OrderId { get; private set; }
    public string OrderCode { get; private set; } = string.Empty;
    public Guid BookingId { get; private set; }
    public decimal Amount { get; private set; }
    public DateTime ProcessedAtUtc { get; private set; } = DateTime.UtcNow;

    private ProcessedMessage() { }

    public ProcessedMessage(Guid eventId, Guid orderId, string orderCode, Guid bookingId, decimal amount)
    {
        EventId = eventId;
        OrderId = orderId;
        OrderCode = orderCode;
        BookingId = bookingId;
        Amount = amount;
        ProcessedAtUtc = DateTime.UtcNow;
    }
}
