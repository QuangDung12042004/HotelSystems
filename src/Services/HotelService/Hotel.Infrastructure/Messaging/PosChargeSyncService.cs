using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Infrastructure.Persistence;
using Hotel.Infrastructure.Persistence.Inbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hotel.Infrastructure.Messaging;

public class PosChargeSyncService : IPosChargeSyncService
{
    private readonly HotelDbContext _db;
    private readonly ILogger<PosChargeSyncService> _logger;
    private readonly IBookingNotificationService? _notificationService;

    public PosChargeSyncService(
        HotelDbContext db,
        ILogger<PosChargeSyncService> logger,
        IBookingNotificationService? notificationService = null)
    {
        _db = db;
        _logger = logger;
        _notificationService = notificationService;
    }

    public async Task<PosChargeSyncResult> ApplyPosRoomChargeAsync(
        PosChargeSyncInput input,
        CancellationToken cancellationToken = default)
    {
        if (input.TotalAmount <= 0)
        {
            throw new DomainException("Số tiền đơn POS cộng vào phòng phải lớn hơn 0.");
        }

        // 1. Chống cộng trùng theo EventId hoặc OrderId (Idempotency)
        bool alreadyProcessed = await _db.ProcessedMessages
            .AnyAsync(
                m => m.EventId == input.EventId || m.OrderId == input.OrderId,
                cancellationToken);

        if (alreadyProcessed)
        {
            var existingBooking = await _db.Bookings
                .AsNoTracking()
                .Where(b => b.Id == input.BookingId)
                .Select(b => new { b.BookingCode, b.TotalAmount })
                .FirstOrDefaultAsync(cancellationToken);

            _logger.LogInformation(
                "Đơn POS {OrderCode} (OrderId={OrderId}) đã được xử lý trước đó. Bỏ qua.",
                input.OrderCode, input.OrderId);

            return new PosChargeSyncResult(
                Applied: false,
                AlreadyProcessed: true,
                BookingCode: existingBooking?.BookingCode ?? string.Empty,
                NewTotalAmount: existingBooking?.TotalAmount ?? 0m);
        }

        // 2. Transaction cộng phí POS vào Booking + ghi ProcessedMessages nguyên tử
        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);

        var booking = await _db.Bookings
            .Include(b => b.Guest)
            .Include(b => b.Room)
            .FirstOrDefaultAsync(b => b.Id == input.BookingId, cancellationToken);

        if (booking is null)
        {
            throw new DomainException($"Không tìm thấy đơn đặt phòng {input.BookingId} cho đơn POS {input.OrderCode}.");
        }

        if (booking.Status != BookingStatus.CheckedIn)
        {
            throw new DomainException("Chỉ có thể cộng phí POS cho đơn đặt phòng đang ở trạng thái Checked-In.");
        }

        var posFolioItem = new FolioItem(
            booking.Id,
            FolioItemType.PosCharge,
            $"Đơn nhà hàng {input.OrderCode}",
            input.TotalAmount,
            referenceCode: input.OrderCode,
            createdBy: "POS");

        booking.AddFolioItem(posFolioItem);
        _db.ProcessedMessages.Add(new ProcessedMessage(
            input.EventId,
            input.OrderId,
            input.OrderCode,
            input.BookingId,
            input.TotalAmount));

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrencyException(
                "Đơn đặt phòng vừa được cập nhật đồng thời khi ghi nhận phí POS. Vui lòng thử lại.",
                ex);
        }

        if (_notificationService is not null && !string.IsNullOrWhiteSpace(booking.Guest?.Email))
        {
            string roomNo = booking.Room?.RoomNumber ?? input.RoomNumber ?? string.Empty;
            await _notificationService.QueuePosChargeAsync(
                booking.Guest.Email,
                booking,
                roomNo,
                input.OrderCode,
                input.TotalAmount,
                cancellationToken);
        }

        _logger.LogInformation(
            "Đã cộng {Amount}đ từ đơn POS {OrderCode} vào Booking {BookingCode} (Tổng mới: {Total}đ).",
            input.TotalAmount, input.OrderCode, booking.BookingCode, booking.TotalAmount);

        return new PosChargeSyncResult(
            Applied: true,
            AlreadyProcessed: false,
            BookingCode: booking.BookingCode,
            NewTotalAmount: booking.TotalAmount);
    }

    public async Task<PosChargeSyncResult> RefundPosRoomChargeAsync(
        PosRefundSyncInput input,
        CancellationToken cancellationToken = default)
    {
        if (input.RefundAmount <= 0m)
        {
            throw new DomainException("Số tiền hoàn hủy đơn POS phải lớn hơn 0.");
        }

        string normalizedOrderCode = input.OrderCode.Trim();
        string refundRef = $"POS-REFUND-{normalizedOrderCode}";
        if (refundRef.Length > 50)
        {
            refundRef = refundRef[..50];
        }

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);

        bool alreadyRefunded = await _db.FolioItems
            .AnyAsync(
                f => f.BookingId == input.BookingId && f.ReferenceCode == refundRef,
                cancellationToken);

        if (alreadyRefunded)
        {
            var existingBooking = await _db.Bookings
                .AsNoTracking()
                .Where(b => b.Id == input.BookingId)
                .Select(b => new { b.BookingCode, b.TotalAmount })
                .FirstOrDefaultAsync(cancellationToken);

            _logger.LogInformation(
                "Hoàn hủy đơn POS {OrderCode} (Ref={RefundRef}) đã được xử lý trước đó. Bỏ qua.",
                normalizedOrderCode, refundRef);

            return new PosChargeSyncResult(
                Applied: false,
                AlreadyProcessed: true,
                BookingCode: existingBooking?.BookingCode ?? string.Empty,
                NewTotalAmount: existingBooking?.TotalAmount ?? 0m);
        }

        var booking = await _db.Bookings
            .Include(b => b.FolioItems)
            .FirstOrDefaultAsync(b => b.Id == input.BookingId, cancellationToken);

        if (booking is null)
        {
            throw new DomainException($"Không tìm thấy đơn đặt phòng {input.BookingId} cho đơn POS {normalizedOrderCode}.");
        }

        bool hasOriginalCharge = await _db.ProcessedMessages
            .AnyAsync(m => m.OrderId == input.OrderId, cancellationToken)
            || booking.FolioItems.Any(f =>
                !f.IsDeleted &&
                string.Equals(f.ReferenceCode, normalizedOrderCode, StringComparison.OrdinalIgnoreCase));

        if (!hasOriginalCharge)
        {
            _logger.LogWarning(
                "Bỏ qua hoàn hủy đơn POS {OrderCode} vì đơn này chưa từng được ghi nhận vào Booking {BookingCode}.",
                normalizedOrderCode, booking.BookingCode);

            return new PosChargeSyncResult(
                Applied: false,
                AlreadyProcessed: true,
                BookingCode: booking.BookingCode,
                NewTotalAmount: booking.TotalAmount);
        }

        if (booking.Status != BookingStatus.CheckedIn)
        {
            throw new DomainException(
                "Chỉ có thể tự động hoàn phí POS cho phòng đang lưu trú (Checked-In). Nếu khách đã Check-out, vui lòng xử lý hoàn tiền thủ công tại Lễ tân.");
        }

        decimal effectiveRefund = Math.Min(input.RefundAmount, booking.TotalAmount);
        string reasonSuffix = string.IsNullOrWhiteSpace(input.Reason) ? string.Empty : $" ({input.Reason.Trim()})";
        string description = $"Hoàn hủy đơn nhà hàng {normalizedOrderCode}{reasonSuffix}";
        if (description.Length > 240)
        {
            description = description[..240];
        }

        // ReferenceCode bắt đầu bằng "POS-" để Booking.AddFolioItem tự động trừ cả TotalAmount và PosCharges
        var refundItem = new FolioItem(
            booking.Id,
            FolioItemType.Adjustment,
            description,
            -effectiveRefund,
            referenceCode: refundRef,
            createdBy: "POS");

        booking.AddFolioItem(refundItem);
        _db.AuditLogs.Add(new AuditLog(
            "POS",
            "System",
            "PosChargeRefunded",
            "Booking",
            booking.BookingCode,
            $"Tự động hoàn -{effectiveRefund:N0}đ vào hóa đơn phòng do hủy đơn POS {normalizedOrderCode}{reasonSuffix}.",
            occurredAtUtc: input.OccurredAtUtc));

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrencyException(
                "Đơn đặt phòng vừa được cập nhật đồng thời khi hoàn phí POS. Vui lòng thử lại.",
                ex);
        }

        _logger.LogInformation(
            "Đã hoàn -{Amount}đ từ hủy đơn POS {OrderCode} cho Booking {BookingCode} (Tổng mới: {Total}đ).",
            effectiveRefund, normalizedOrderCode, booking.BookingCode, booking.TotalAmount);

        return new PosChargeSyncResult(
            Applied: true,
            AlreadyProcessed: false,
            BookingCode: booking.BookingCode,
            NewTotalAmount: booking.TotalAmount);
    }
}
