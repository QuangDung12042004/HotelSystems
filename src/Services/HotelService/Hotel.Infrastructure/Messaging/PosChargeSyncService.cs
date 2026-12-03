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
}
