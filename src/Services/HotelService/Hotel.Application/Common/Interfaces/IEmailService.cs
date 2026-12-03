namespace Hotel.Application.Common.Interfaces;

public record EmailMessage(
    string ToEmail,
    string Subject,
    string HtmlBody);

public record EmailDeliveryRecord(
    DateTime TimestampUtc,
    string ToEmail,
    string Subject,
    string Status,
    string? Error = null);

public record EmailStatusSnapshot(
    bool IsSmtpConfigured,
    string? SmtpHost,
    string FromAddress,
    IReadOnlyList<EmailDeliveryRecord> RecentEmails);

public interface IEmailService
{
    ValueTask QueueEmailAsync(EmailMessage message, CancellationToken cancellationToken = default);
}

public interface IEmailStatusReader
{
    EmailStatusSnapshot GetStatus();
}
