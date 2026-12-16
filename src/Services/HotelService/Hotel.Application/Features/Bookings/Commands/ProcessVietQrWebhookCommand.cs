using System.Text.RegularExpressions;
using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record ProcessVietQrWebhookCommand(
    string Provider,
    string ExternalTransactionId,
    decimal TransferAmount,
    string TransferContent,
    string? ReferenceCode = null,
    string? Gateway = null) : IRequest<ProcessVietQrWebhookResult>;

public record ProcessVietQrWebhookResult(
    bool Matched,
    bool AlreadyProcessed,
    string? BookingCode,
    Guid? BookingId,
    Guid? PaymentId,
    string Message);

public class ProcessVietQrWebhookCommandValidator : AbstractValidator<ProcessVietQrWebhookCommand>
{
    public ProcessVietQrWebhookCommandValidator()
    {
        RuleFor(x => x.ExternalTransactionId)
            .NotEmpty().WithMessage("Mã giao dịch Webhook không được để trống.");
        RuleFor(x => x.TransferAmount)
            .GreaterThan(0).WithMessage("Số tiền chuyển khoản phải lớn hơn 0.");
    }
}

internal sealed class ProcessVietQrWebhookCommandHandler
    : IRequestHandler<ProcessVietQrWebhookCommand, ProcessVietQrWebhookResult>
{
    private static readonly Regex BookingCodeRegex = new(
        @"BK-\d{8}-[A-Z0-9]{4,8}",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock _clock;
    private readonly IWebhookIdempotencyStore _idempotencyStore;
    private readonly IBookingNotificationService? _notificationService;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public ProcessVietQrWebhookCommandHandler(
        IUnitOfWork unitOfWork,
        IClock clock,
        IWebhookIdempotencyStore idempotencyStore,
        IBookingNotificationService? notificationService = null,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
        _idempotencyStore = idempotencyStore;
        _notificationService = notificationService;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task<ProcessVietQrWebhookResult> Handle(
        ProcessVietQrWebhookCommand request,
        CancellationToken cancellationToken)
    {
        string provider = string.IsNullOrWhiteSpace(request.Provider) ? "VietQR" : request.Provider.Trim();
        string externalTxId = request.ExternalTransactionId.Trim();

        if (await _idempotencyStore.ExistsAsync(provider, externalTxId, cancellationToken))
        {
            return new ProcessVietQrWebhookResult(
                true,
                true,
                null,
                null,
                null,
                $"Giao dịch {externalTxId} đã được xử lý trước đó (Idempotent).");
        }

        string searchBlob = $"{request.TransferContent} {request.ReferenceCode}".Trim();
        var match = BookingCodeRegex.Match(searchBlob);
        if (!match.Success)
        {
            return new ProcessVietQrWebhookResult(
                false,
                false,
                null,
                null,
                null,
                "Không tìm thấy mã đặt phòng BK-YYYYMMDD-XXXXXX trong nội dung chuyển khoản.");
        }

        string bookingCode = match.Value.ToUpperInvariant();
        var booking = await _unitOfWork.Bookings.GetByCodeWithFolioAsync(bookingCode, cancellationToken);
        if (booking is null)
        {
            return new ProcessVietQrWebhookResult(
                false,
                false,
                bookingCode,
                null,
                null,
                $"Không tìm thấy đơn đặt phòng {bookingCode}.");
        }

        if (booking.Status is BookingStatus.Cancelled or BookingStatus.NoShow)
        {
            await _idempotencyStore.RecordAsync(
                provider,
                externalTxId,
                booking.BookingCode,
                request.TransferAmount,
                request.TransferContent,
                _clock.UtcNow,
                cancellationToken);

            await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                "vietqr-webhook",
                "System",
                "VietQrWebhookIgnored",
                "Booking",
                booking.BookingCode,
                $"Bỏ qua webhook {request.TransferAmount:N0}đ (TX: {externalTxId}) vì đơn {booking.BookingCode} đã ở trạng thái {booking.Status}.",
                occurredAtUtc: _clock.UtcNow), cancellationToken);

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            return new ProcessVietQrWebhookResult(
                false,
                false,
                booking.BookingCode,
                booking.Id,
                null,
                $"Đơn {booking.BookingCode} đang ở trạng thái {booking.Status}, không thể cộng cọc tự động.");
        }

        Payment? verifiedPayment = null;
        decimal appliedAmount = 0m;
        decimal overpaymentAmount = 0m;

        await _unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var pendingPayments = booking.Payments
                .Where(p => !p.IsDeleted && p.Status == PaymentStatus.PendingVerification)
                .OrderBy(p => p.PaidAtUtc)
                .ToList();

            var matchedPending = pendingPayments.FirstOrDefault(p => p.Amount == request.TransferAmount)
                ?? pendingPayments.FirstOrDefault(p => p.Amount <= request.TransferAmount);

            if (matchedPending is not null)
            {
                verifiedPayment = booking.VerifyPayment(matchedPending.Id, "vietqr-webhook", _clock.UtcNow);
                appliedAmount += verifiedPayment.Amount;

                // Nếu khách chuyển nhiều hơn khoản cọc đã khai báo trước đó, tự động ghi nhận phần chênh lệch vào hóa đơn
                decimal surplus = request.TransferAmount - matchedPending.Amount;
                if (surplus > 0m && booking.BalanceDue > 0m)
                {
                    decimal extraCredit = Math.Min(surplus, booking.BalanceDue);
                    var extraPayment = new Payment(
                        booking.Id,
                        extraCredit,
                        PaymentMethod.VietQr,
                        PaymentType.Deposit,
                        "vietqr-webhook",
                        note: $"Tự động ghi nhận phần chuyển khoản bổ sung từ Webhook {provider} ({request.Gateway ?? "Bank"})",
                        transactionRef: string.IsNullOrWhiteSpace(request.ReferenceCode) ? externalTxId : request.ReferenceCode,
                        status: PaymentStatus.Verified,
                        paidAtUtc: _clock.UtcNow);
                    booking.RecordPayment(extraPayment);
                    appliedAmount += extraCredit;
                }
            }
            else if (booking.BalanceDue > 0m)
            {
                decimal creditAmount = Math.Min(request.TransferAmount, booking.BalanceDue);
                verifiedPayment = new Payment(
                    booking.Id,
                    creditAmount,
                    PaymentMethod.VietQr,
                    PaymentType.Deposit,
                    "vietqr-webhook",
                    note: $"Tự động xác nhận từ Webhook {provider} ({request.Gateway ?? "Bank"})",
                    transactionRef: string.IsNullOrWhiteSpace(request.ReferenceCode) ? externalTxId : request.ReferenceCode,
                    status: PaymentStatus.Verified,
                    paidAtUtc: _clock.UtcNow);

                booking.RecordPayment(verifiedPayment);
                appliedAmount += creditAmount;

                if (booking.Status == BookingStatus.Pending)
                {
                    booking.Confirm(_clock.UtcNow);
                }
            }

            overpaymentAmount = Math.Max(0m, request.TransferAmount - appliedAmount);

            await _idempotencyStore.RecordAsync(
                provider,
                externalTxId,
                booking.BookingCode,
                request.TransferAmount,
                request.TransferContent,
                _clock.UtcNow,
                cancellationToken);

            string summary = verifiedPayment is not null
                ? $"Webhook {provider} tự động xác nhận {appliedAmount:N0}đ (TX: {externalTxId}) cho đơn {booking.BookingCode}."
                : $"Webhook {provider} ghi nhận giao dịch {request.TransferAmount:N0}đ (TX: {externalTxId}) nhưng đơn {booking.BookingCode} đã đủ thanh toán.";

            await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                "vietqr-webhook",
                "System",
                "VietQrWebhookAutoVerified",
                "Booking",
                booking.BookingCode,
                summary,
                occurredAtUtc: _clock.UtcNow), cancellationToken);

            if (overpaymentAmount > 0m)
            {
                await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                    "vietqr-webhook",
                    "System",
                    "VietQrWebhookOverpayment",
                    "Booking",
                    booking.BookingCode,
                    $"CẢNH BÁO CHUYỂN DƯ: Khách chuyển {request.TransferAmount:N0}đ (TX: {externalTxId}) cho đơn {booking.BookingCode}, đã hạch toán {appliedAmount:N0}đ, dư {overpaymentAmount:N0}đ cần kế toán đối soát hoàn trả.",
                    occurredAtUtc: _clock.UtcNow), cancellationToken);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await _unitOfWork.CommitTransactionAsync(cancellationToken);
        }
        catch
        {
            await _unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }

        if (verifiedPayment is not null || overpaymentAmount > 0m)
        {
            if (_realtimeNotifier is not null)
            {
                string rtMessage = overpaymentAmount > 0m
                    ? $"VietQR xác nhận {appliedAmount:N0}đ cho đơn {booking.BookingCode} (chuyển dư {overpaymentAmount:N0}đ cần hoàn lại)."
                    : $"VietQR tự động xác nhận {appliedAmount:N0}đ cho đơn {booking.BookingCode}.";
                await _realtimeNotifier.NotifyBookingChangedAsync(
                    booking.BookingCode,
                    overpaymentAmount > 0m ? "PaymentOverpaymentAlert" : "PaymentAutoVerified",
                    rtMessage,
                    cancellationToken);
            }

            if (verifiedPayment is not null && _notificationService is not null && booking.GuestId.HasValue)
            {
                var guest = await _unitOfWork.Guests.GetByIdAsync(booking.GuestId.Value, cancellationToken);
                if (!string.IsNullOrWhiteSpace(guest?.Email))
                {
                    await _notificationService.QueuePaymentReceiptAsync(
                        guest.Email,
                        booking,
                        booking.Room?.RoomNumber ?? string.Empty,
                        verifiedPayment,
                        cancellationToken);
                }
            }
        }

        string responseMessage = verifiedPayment is not null
            ? (overpaymentAmount > 0m
                ? $"Đã tự động xác nhận {appliedAmount:N0}đ cho đơn {booking.BookingCode}. Lưu ý: khách chuyển dư {overpaymentAmount:N0}đ (đã ghi nhật ký đối soát hoàn tiền)."
                : $"Đã tự động xác nhận {appliedAmount:N0}đ và cập nhật đơn {booking.BookingCode}.")
            : $"Đơn {booking.BookingCode} đã thanh toán đủ từ trước. Khoản chuyển dư {overpaymentAmount:N0}đ đã được ghi nhật ký đối soát hoàn tiền.";

        return new ProcessVietQrWebhookResult(
            true,
            false,
            booking.BookingCode,
            booking.Id,
            verifiedPayment?.Id,
            responseMessage);
    }
}
