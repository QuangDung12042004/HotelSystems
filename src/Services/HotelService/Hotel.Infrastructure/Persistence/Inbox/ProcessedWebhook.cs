namespace Hotel.Infrastructure.Persistence.Inbox;

public class ProcessedWebhook
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Provider { get; set; } = string.Empty;
    public string ExternalTransactionId { get; set; } = string.Empty;
    public string? BookingCode { get; set; }
    public decimal Amount { get; set; }
    public string? RawContent { get; set; }
    public DateTime ProcessedAtUtc { get; set; }
}
