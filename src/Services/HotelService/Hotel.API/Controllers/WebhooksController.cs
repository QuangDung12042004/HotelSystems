using System.Security.Cryptography;
using System.Text;
using Hotel.Application.Features.Bookings.Commands;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/webhooks")]
public class WebhooksController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IConfiguration _configuration;

    public WebhooksController(ISender sender, IConfiguration configuration)
    {
        _sender = sender;
        _configuration = configuration;
    }

    // Payload linh hoạt tương thích SePay / Casso / PayOS
    public record VietQrWebhookPayload(
        string? Id = null,
        string? Gateway = null,
        string? TransferType = null,
        decimal TransferAmount = 0m,
        decimal Amount = 0m,
        string? Content = null,
        string? Description = null,
        string? ReferenceCode = null);

    [AllowAnonymous]
    [HttpPost("vietqr")]
    public async Task<IActionResult> ReceiveVietQr(
        [FromBody] VietQrWebhookPayload payload,
        CancellationToken cancellationToken)
    {
        if (!IsValidWebhookSecret())
        {
            return Unauthorized(new { message = "Webhook API key không hợp lệ." });
        }

        if (!string.IsNullOrWhiteSpace(payload.TransferType)
            && !string.Equals(payload.TransferType.Trim(), "in", StringComparison.OrdinalIgnoreCase))
        {
            return Ok(new { matched = false, ignored = true, message = "Bỏ qua giao dịch tiền ra (out)." });
        }

        decimal effectiveAmount = payload.TransferAmount > 0m ? payload.TransferAmount : payload.Amount;
        if (effectiveAmount <= 0m)
        {
            return BadRequest(new { message = "Số tiền chuyển khoản phải lớn hơn 0." });
        }

        string effectiveContent = !string.IsNullOrWhiteSpace(payload.Content)
            ? payload.Content
            : (payload.Description ?? string.Empty);

        string? externalTxId = !string.IsNullOrWhiteSpace(payload.Id)
            ? payload.Id.Trim()
            : (!string.IsNullOrWhiteSpace(payload.ReferenceCode) ? payload.ReferenceCode.Trim() : null);

        if (string.IsNullOrWhiteSpace(externalTxId))
        {
            return BadRequest(new
            {
                message = "Thiếu mã giao dịch (id hoặc referenceCode) từ cổng thanh toán để đảm bảo chống cộng trùng."
            });
        }

        var result = await _sender.Send(new ProcessVietQrWebhookCommand(
            Provider: string.IsNullOrWhiteSpace(payload.Gateway) ? "VietQR" : payload.Gateway!,
            ExternalTransactionId: externalTxId,
            TransferAmount: effectiveAmount,
            TransferContent: effectiveContent,
            ReferenceCode: payload.ReferenceCode,
            Gateway: payload.Gateway), cancellationToken);

        return Ok(result);
    }

    public record SimulateVietQrRequest(
        string BookingCode,
        decimal Amount,
        string? TransactionId = null);

    // Endpoint nội bộ dành riêng cho Admin/Manager kiểm thử luồng đối soát tự động trên giao diện
    [Authorize(Roles = "Admin,Manager")]
    [HttpPost("vietqr/simulate")]
    public async Task<IActionResult> SimulateVietQr(
        [FromBody] SimulateVietQrRequest request,
        CancellationToken cancellationToken)
    {
        string txId = string.IsNullOrWhiteSpace(request.TransactionId)
            ? $"SIM-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}"
            : request.TransactionId.Trim();

        var result = await _sender.Send(new ProcessVietQrWebhookCommand(
            Provider: "VietQR-Simulator",
            ExternalTransactionId: txId,
            TransferAmount: request.Amount,
            TransferContent: $"ASA {request.BookingCode.Trim().ToUpperInvariant()} CHUYEN KHOAN DAT COC",
            ReferenceCode: txId,
            Gateway: "TPBank"), cancellationToken);

        return Ok(result);
    }

    private bool IsValidWebhookSecret()
    {
        string? expected = _configuration["WebhookSettings:VietQrSecret"];
        if (string.IsNullOrWhiteSpace(expected)) return false;

        string? provided = null;
        if (Request.Headers.TryGetValue("X-Webhook-Secret", out var secretHeader))
        {
            provided = secretHeader.ToString().Trim();
        }
        else if (Request.Headers.TryGetValue("Authorization", out var authHeader))
        {
            string rawAuth = authHeader.ToString().Trim();
            if (rawAuth.StartsWith("Apikey ", StringComparison.OrdinalIgnoreCase))
            {
                provided = rawAuth["Apikey ".Length..].Trim();
            }
            else if (rawAuth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            {
                provided = rawAuth["Bearer ".Length..].Trim();
            }
        }

        if (string.IsNullOrWhiteSpace(provided)) return false;

        byte[] expectedBytes = Encoding.UTF8.GetBytes(expected);
        byte[] providedBytes = Encoding.UTF8.GetBytes(provided);
        return CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes);
    }
}
