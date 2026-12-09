namespace Hotel.Application.Common.Interfaces;

public interface IWebhookIdempotencyStore
{
    Task<bool> ExistsAsync(string provider, string externalTransactionId, CancellationToken cancellationToken = default);

    Task RecordAsync(
        string provider,
        string externalTransactionId,
        string? bookingCode,
        decimal amount,
        string? rawContent,
        DateTime processedAtUtc,
        CancellationToken cancellationToken = default);
}
