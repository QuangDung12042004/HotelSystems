using Hotel.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Net.Mail;
using System.Threading.Channels;

namespace Hotel.Infrastructure.Notifications;

/// <summary>
/// Hàng đợi gửi Email bất đồng bộ bằng Channel + BackgroundService để không làm chậm các API nghiệp vụ.
/// Nếu chưa cấu hình EmailSettings:SmtpHost, hệ thống ghi log mô phỏng an toàn.
/// </summary>
public sealed class BackgroundEmailService : BackgroundService, IEmailService, IEmailStatusReader
{
    private readonly Channel<EmailMessage> _queue = Channel.CreateBounded<EmailMessage>(
        new BoundedChannelOptions(500)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });

    private readonly ConcurrentQueue<EmailDeliveryRecord> _recentEmails = new();
    private readonly IConfiguration _configuration;
    private readonly ILogger<BackgroundEmailService> _logger;

    public BackgroundEmailService(
        IConfiguration configuration,
        ILogger<BackgroundEmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public ValueTask QueueEmailAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(message.ToEmail))
        {
            return ValueTask.CompletedTask;
        }

        return _queue.Writer.WriteAsync(message, cancellationToken);
    }

    public EmailStatusSnapshot GetStatus()
    {
        string? smtpHost = _configuration["EmailSettings:SmtpHost"]?.Trim();
        string fromAddress = _configuration["EmailSettings:FromAddress"]?.Trim()
            ?? _configuration["EmailSettings:SmtpUser"]?.Trim()
            ?? "no-reply@asagrand.id.vn";

        return new EmailStatusSnapshot(
            IsSmtpConfigured: !string.IsNullOrWhiteSpace(smtpHost),
            SmtpHost: string.IsNullOrWhiteSpace(smtpHost) ? null : smtpHost,
            FromAddress: fromAddress,
            RecentEmails: _recentEmails.Reverse().ToArray());
    }

    private void RecordHistory(EmailDeliveryRecord record)
    {
        _recentEmails.Enqueue(record);
        while (_recentEmails.Count > 30)
        {
            _recentEmails.TryDequeue(out _);
        }
    }

    private static readonly TimeSpan[] RetryDelays =
    [
        TimeSpan.FromSeconds(2),
        TimeSpan.FromSeconds(6)
    ];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var message in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await SendWithRetryAsync(message, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                RecordHistory(new EmailDeliveryRecord(
                    DateTime.UtcNow,
                    message.ToEmail,
                    message.Subject,
                    "Failed",
                    ex.Message));
                _logger.LogError(ex, "Gửi email thất bại sau khi đã thử lại tới {ToEmail} với tiêu đề '{Subject}'.",
                    message.ToEmail, message.Subject);
            }
        }
    }

    private async Task SendWithRetryAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        for (int attempt = 0; ; attempt++)
        {
            try
            {
                await SendAsync(message, cancellationToken);
                return;
            }
            catch (Exception ex) when (IsTransientSmtpError(ex) && attempt < RetryDelays.Length && !cancellationToken.IsCancellationRequested)
            {
                TimeSpan delay = RetryDelays[attempt];
                _logger.LogWarning(
                    ex,
                    "Lỗi SMTP tạm thời khi gửi email tới {ToEmail} (lần {Attempt}/{MaxAttempts}). Thử lại sau {DelaySeconds}s.",
                    message.ToEmail,
                    attempt + 1,
                    RetryDelays.Length + 1,
                    delay.TotalSeconds);
                await Task.Delay(delay, cancellationToken);
            }
        }
    }

    private static bool IsTransientSmtpError(Exception ex) =>
        ex is SmtpException or IOException or TimeoutException;

    private async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        string? smtpHost = _configuration["EmailSettings:SmtpHost"]?.Trim();
        if (string.IsNullOrWhiteSpace(smtpHost))
        {
            RecordHistory(new EmailDeliveryRecord(
                DateTime.UtcNow,
                message.ToEmail,
                message.Subject,
                "Preview",
                "Chưa cấu hình EmailSettings:SmtpHost — đang ở chế độ Preview."));
            _logger.LogInformation(
                "[Email Preview - chưa cấu hình SMTP] To: {ToEmail} | Subject: {Subject}",
                message.ToEmail,
                message.Subject);
            return;
        }

        int smtpPort = int.TryParse(_configuration["EmailSettings:SmtpPort"], out int parsedPort)
            ? parsedPort
            : 587;
        string? smtpUser = _configuration["EmailSettings:SmtpUser"]?.Trim();
        string? smtpPass = _configuration["EmailSettings:SmtpPassword"];
        string fromAddress = _configuration["EmailSettings:FromAddress"]?.Trim()
            ?? smtpUser
            ?? "no-reply@asagrand.id.vn";
        string fromName = _configuration["EmailSettings:FromName"]?.Trim()
            ?? "ASA Grand Forest Sanctuary";
        bool enableSsl = !bool.TryParse(_configuration["EmailSettings:EnableSsl"], out bool parsedSsl) || parsedSsl;

        using var mail = new MailMessage
        {
            From = new MailAddress(fromAddress, fromName),
            Subject = message.Subject,
            Body = message.HtmlBody,
            IsBodyHtml = true
        };
        mail.To.Add(message.ToEmail);

        using var client = new SmtpClient(smtpHost, smtpPort)
        {
            EnableSsl = enableSsl,
            Timeout = 15_000
        };

        if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPass))
        {
            client.Credentials = new NetworkCredential(smtpUser, smtpPass);
        }

        await client.SendMailAsync(mail, cancellationToken);
        RecordHistory(new EmailDeliveryRecord(
            DateTime.UtcNow,
            message.ToEmail,
            message.Subject,
            "Sent"));
        _logger.LogInformation("Đã gửi email thành công tới {ToEmail} ({Subject}).",
            message.ToEmail, message.Subject);
    }
}
