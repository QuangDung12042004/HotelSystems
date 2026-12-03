using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;

namespace Hotel.Infrastructure.Notifications;

public sealed class BookingNotificationService : IBookingNotificationService
{
    private readonly IEmailService _emailService;
    private readonly IClock _clock;

    public BookingNotificationService(IEmailService emailService, IClock clock)
    {
        _emailService = emailService;
        _clock = clock;
    }

    public ValueTask QueueBookingConfirmationAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        string roomTypeName,
        CancellationToken cancellationToken = default)
    {
        DateTime deadlineVn = booking.CheckInDeadlineUtc + _clock.HotelUtcOffset;
        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#64748b;margin-top:0;">Xác nhận đặt phòng trực tuyến</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào <strong>{System.Net.WebUtility.HtmlEncode(booking.GuestName)}</strong>,</p>
              <p>Cảm ơn Quý khách đã đặt phòng tại ASA Grand Forest Sanctuary. Thông tin đặt phòng của Quý khách:</p>
              <ul>
                <li><strong>Mã đặt phòng:</strong> {booking.BookingCode}</li>
                <li><strong>Phòng:</strong> P.{System.Net.WebUtility.HtmlEncode(roomNumber)} ({System.Net.WebUtility.HtmlEncode(roomTypeName)})</li>
                <li><strong>Nhận phòng:</strong> {booking.CheckInDate:dd/MM/yyyy} (từ 14:00)</li>
                <li><strong>Trả phòng:</strong> {booking.CheckOutDate:dd/MM/yyyy} (trước 12:00)</li>
                <li><strong>Số khách:</strong> {booking.Adults} người lớn{(booking.Children > 0 ? $", {booking.Children} trẻ em" : "")}</li>
                <li><strong>Tổng dự kiến:</strong> {booking.TotalAmount:N0} VNĐ</li>
                <li><strong>Hạn giữ phòng:</strong> {deadlineVn:HH:mm dd/MM/yyyy} (giờ VN)</li>
              </ul>
              <p style="font-size:13px;color:#475569;">Quý khách có thể dùng <strong>Mã đặt phòng</strong> và <strong>Số điện thoại</strong> để tra cứu hoặc hủy trực tuyến trên website bất cứ lúc nào trước khi nhận phòng.</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                $"[ASA Grand] Xác nhận đặt phòng {booking.BookingCode} — P.{roomNumber}",
                body),
            cancellationToken);
    }

    public ValueTask QueueBookingCancelledAsync(
        string toEmail,
        Booking booking,
        string reason,
        CancellationToken cancellationToken = default)
    {
        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#be123c;margin-top:0;">Thông báo hủy đơn đặt phòng</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào <strong>{System.Net.WebUtility.HtmlEncode(booking.GuestName)}</strong>,</p>
              <p>Đơn đặt phòng <strong>{booking.BookingCode}</strong> ({booking.CheckInDate:dd/MM/yyyy} → {booking.CheckOutDate:dd/MM/yyyy}) đã được chuyển sang trạng thái <strong>Đã hủy</strong>.</p>
              <p><strong>Lý do:</strong> {System.Net.WebUtility.HtmlEncode(reason)}</p>
              <p style="font-size:13px;color:#475569;">Rất mong được đón tiếp Quý khách vào một dịp gần nhất!</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                $"[ASA Grand] Thông báo hủy đặt phòng {booking.BookingCode}",
                body),
            cancellationToken);
    }

    public ValueTask QueueCheckOutReceiptAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        CancellationToken cancellationToken = default)
    {
        string rows = string.Join("", booking.FolioItems
            .Where(f => !f.IsDeleted)
            .OrderBy(f => f.CreatedAt)
            .Select(f => $"<li>{System.Net.WebUtility.HtmlEncode(f.Description)}: <strong>{f.Amount:N0} VNĐ</strong></li>"));

        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#047857;margin-top:0;">Biên lai thanh toán lưu trú (Check-out)</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào <strong>{System.Net.WebUtility.HtmlEncode(booking.GuestName)}</strong>,</p>
              <p>Cảm ơn Quý khách đã lưu trú tại phòng <strong>P.{System.Net.WebUtility.HtmlEncode(roomNumber)}</strong> (Mã đơn <strong>{booking.BookingCode}</strong>).</p>
              <ul>{rows}</ul>
              <p><strong>Tổng chi phí phát sinh:</strong> {booking.TotalAmount:N0} VNĐ<br />
                 <strong>Tổng đã thanh toán:</strong> {booking.PaidAmount:N0} VNĐ<br />
                 <strong>Còn lại:</strong> {booking.BalanceDue:N0} VNĐ</p>
              <p style="font-size:13px;color:#475569;">Chúc Quý khách có một hành trình bình an và hẹn gặp lại tại ASA Grand!</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                $"[ASA Grand] Biên lai thanh toán {booking.BookingCode}",
                body),
            cancellationToken);
    }

    public ValueTask QueuePaymentReceiptAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        Payment payment,
        CancellationToken cancellationToken = default)
    {
        string typeLabel = payment.Type switch
        {
            PaymentType.Deposit => "Đặt cọc giữ phòng",
            PaymentType.Refund => "Hoàn tiền",
            _ => "Thanh toán lưu trú"
        };
        string methodLabel = payment.Method switch
        {
            PaymentMethod.VietQr => "VietQR (TPBank)",
            PaymentMethod.BankTransfer => "Chuyển khoản ngân hàng",
            PaymentMethod.Card => "Thẻ ngân hàng",
            _ => "Tiền mặt"
        };
        string refHtml = string.IsNullOrWhiteSpace(payment.TransactionRef)
            ? string.Empty
            : $"<li><strong>Mã tham chiếu:</strong> {System.Net.WebUtility.HtmlEncode(payment.TransactionRef)}</li>";

        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#047857;margin-top:0;">Xác nhận giao dịch thanh toán</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào <strong>{System.Net.WebUtility.HtmlEncode(booking.GuestName)}</strong>,</p>
              <p>Hệ thống vừa ghi nhận giao dịch cho đơn <strong>{booking.BookingCode}</strong> (Phòng <strong>P.{System.Net.WebUtility.HtmlEncode(roomNumber)}</strong>):</p>
              <ul>
                <li><strong>Loại giao dịch:</strong> {typeLabel}</li>
                <li><strong>Hình thức:</strong> {methodLabel}</li>
                <li><strong>Số tiền:</strong> <strong style="color:#047857;">{payment.Amount:N0} VNĐ</strong></li>
                {refHtml}
              </ul>
              <p><strong>Tổng chi phí đơn:</strong> {booking.TotalAmount:N0} VNĐ<br />
                 <strong>Tổng đã thanh toán:</strong> {booking.PaidAmount:N0} VNĐ<br />
                 <strong>Còn lại:</strong> {booking.BalanceDue:N0} VNĐ</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                $"[ASA Grand] Xác nhận {typeLabel.ToLowerInvariant()} {booking.BookingCode} ({payment.Amount:N0}đ)",
                body),
            cancellationToken);
    }

    public ValueTask QueuePosChargeAsync(
        string toEmail,
        Booking booking,
        string roomNumber,
        string orderCode,
        decimal orderAmount,
        CancellationToken cancellationToken = default)
    {
        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#b45309;margin-top:0;">Thông báo ghi nợ dịch vụ Nhà hàng / Room Service</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào <strong>{System.Net.WebUtility.HtmlEncode(booking.GuestName)}</strong>,</p>
              <p>Đơn dịch vụ nhà hàng <strong>{System.Net.WebUtility.HtmlEncode(orderCode)}</strong> đã được ghi nhận vào hóa đơn phòng <strong>P.{System.Net.WebUtility.HtmlEncode(roomNumber)}</strong> (Mã đơn <strong>{booking.BookingCode}</strong>):</p>
              <ul>
                <li><strong>Giá trị đơn POS:</strong> <strong>+{orderAmount:N0} VNĐ</strong></li>
                <li><strong>Tổng dịch vụ POS hiện tại:</strong> {booking.PosCharges:N0} VNĐ</li>
              </ul>
              <p><strong>Tổng hóa đơn mới:</strong> {booking.TotalAmount:N0} VNĐ<br />
                 <strong>Đã thanh toán / cọc:</strong> {booking.PaidAmount:N0} VNĐ<br />
                 <strong>Còn lại khi Check-out:</strong> {booking.BalanceDue:N0} VNĐ</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                $"[ASA Grand] Ghi nhận dịch vụ POS {orderCode} — P.{roomNumber}",
                body),
            cancellationToken);
    }

    public ValueTask QueueTestEmailAsync(
        string toEmail,
        string triggeredBy,
        CancellationToken cancellationToken = default)
    {
        string body = $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#141a23;line-height:1.6;">
              <h2 style="color:#0f1722;margin-bottom:4px;">ASA Grand Forest Sanctuary</h2>
              <p style="color:#047857;margin-top:0;">Kiểm tra kết nối gửi Email tự động (SMTP)</p>
              <hr style="border:none;border-top:1px dashed #cbd5e1;" />
              <p>Xin chào,</p>
              <p>Đây là email kiểm thử từ hệ thống quản lý khách sạn <strong>ASA Grand PMS</strong> được kích hoạt bởi <strong>@{System.Net.WebUtility.HtmlEncode(triggeredBy)}</strong> lúc {_clock.HotelLocalNow:HH:mm dd/MM/yyyy} (giờ VN).</p>
              <p style="font-size:13px;color:#475569;">Nếu bạn nhận được thư này, hệ thống Email xác nhận đặt phòng, hủy phòng và hóa đơn Check-out đã sẵn sàng hoạt động.</p>
            </div>
            """;

        return _emailService.QueueEmailAsync(
            new EmailMessage(
                toEmail,
                "[ASA Grand] Kiểm tra kết nối Email SMTP thành công",
                body),
            cancellationToken);
    }
}
