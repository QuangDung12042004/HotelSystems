using Hotel.Application.Common.Interfaces;
using Hotel.Infrastructure.Persistence;
using Hotel.Infrastructure.Persistence.Inbox;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Services;

public sealed class WebhookIdempotencyStore : IWebhookIdempotencyStore
{
    private readonly HotelDbContext _context;

    public WebhookIdempotencyStore(HotelDbContext context)
    {
        _context = context;
    }

    public Task<bool> ExistsAsync(
        string provider,
        string externalTransactionId,
        CancellationToken cancellationToken = default)
    {
        string normalizedProvider = provider.Trim();
        string normalizedTx = externalTransactionId.Trim();
        return _context.ProcessedWebhooks.AnyAsync(
            w => w.Provider == normalizedProvider && w.ExternalTransactionId == normalizedTx,
            cancellationToken);
    }

    public async Task RecordAsync(
        string provider,
        string externalTransactionId,
        string? bookingCode,
        decimal amount,
        string? rawContent,
        DateTime processedAtUtc,
        CancellationToken cancellationToken = default)
    {
        string? trimmedRaw = string.IsNullOrWhiteSpace(rawContent)
            ? null
            : (rawContent.Trim().Length <= 500 ? rawContent.Trim() : rawContent.Trim()[..500]);

        await _context.ProcessedWebhooks.AddAsync(new ProcessedWebhook
        {
            Provider = provider.Trim(),
            ExternalTransactionId = externalTransactionId.Trim(),
            BookingCode = string.IsNullOrWhiteSpace(bookingCode) ? null : bookingCode.Trim().ToUpperInvariant(),
            Amount = amount,
            RawContent = trimmedRaw,
            ProcessedAtUtc = DateTime.SpecifyKind(processedAtUtc, DateTimeKind.Utc)
        }, cancellationToken);
    }
}
