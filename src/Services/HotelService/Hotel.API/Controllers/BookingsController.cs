using Hotel.Application.Common.Interfaces;
using Hotel.Application.Features.Bookings.Commands;
using Hotel.Application.Features.Bookings.Queries;
using Hotel.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Hotel.API.Controllers;

[ApiController]
[Route("api/bookings")]
[Authorize(Roles = "Admin,Manager,Receptionist")]
public class BookingsController : ControllerBase
{
    private readonly ISender _sender;
    private readonly ICurrentUserService _currentUser;
    private readonly IClock _clock;

    public BookingsController(
        ISender sender,
        ICurrentUserService currentUser,
        IClock clock)
    {
        _sender = sender;
        _currentUser = currentUser;
        _clock = clock;
    }

    // 0. API công khai cho Khách hàng đặt phòng trực tuyến từ Website (khởi tạo ở trạng thái Pending, giữ chỗ 60 phút)
    [AllowAnonymous]
    [HttpPost("public")]
    public async Task<IActionResult> CreatePublicBooking(
        [FromBody] CreateBookingCommand command,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            command with { IsPublicOnlineBooking = true },
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new
        {
            id = result.Id,
            bookingCode = result.BookingCode,
            totalAmount = result.TotalAmount,
            status = result.Status
        });
    }

    // 0b. API công khai tra cứu đơn đặt phòng bằng Mã Booking + Số điện thoại
    [AllowAnonymous]
    [HttpGet("public/lookup")]
    public async Task<IActionResult> LookupPublicBooking(
        [FromQuery] string code = "",
        [FromQuery] string phone = "",
        CancellationToken cancellationToken = default)
    {
        var booking = await _sender.Send(
            new LookupPublicBookingQuery(code, phone),
            cancellationToken);

        if (booking is null)
        {
            return NotFound(new { message = "Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập." });
        }

        return Ok(booking);
    }

    public record PublicCancelBookingRequest(string Code = "", string Phone = "");

    // 0c. API công khai cho phép khách tự hủy đơn Pending/Confirmed chưa cọc bằng Mã Booking + Số điện thoại
    [AllowAnonymous]
    [HttpPost("public/cancel")]
    public async Task<IActionResult> CancelPublicBooking(
        [FromBody] PublicCancelBookingRequest request,
        CancellationToken cancellationToken = default)
    {
        var cancelled = await _sender.Send(
            new CancelPublicBookingCommand(request.Code, request.Phone),
            cancellationToken);

        if (cancelled is null)
        {
            return NotFound(new { message = "Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập." });
        }

        return Ok(cancelled);
    }

    public record PublicDepositRequest(
        string Code = "",
        string Phone = "",
        decimal Amount = 0,
        PaymentMethod Method = PaymentMethod.VietQr,
        string? TransactionRef = null);

    // 0d. API công khai cho phép khách khai báo đặt cọc trực tuyến (VietQR / Chuyển khoản — PendingVerification)
    [AllowAnonymous]
    [HttpPost("public/deposit")]
    public async Task<IActionResult> SubmitPublicDeposit(
        [FromBody] PublicDepositRequest request,
        CancellationToken cancellationToken = default)
    {
        var updated = await _sender.Send(
            new SubmitPublicDepositCommand(
                request.Code,
                request.Phone,
                request.Amount,
                request.Method,
                request.TransactionRef),
            cancellationToken);

        if (updated is null)
        {
            return NotFound(new { message = "Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại đã nhập." });
        }

        return Ok(updated);
    }

    [HttpGet]
    public async Task<IActionResult> GetBookings(
        [FromQuery] int? status,
        [FromQuery] string? q,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new GetBookingsQuery(status, q), cancellationToken);
        return Ok(result);
    }

    // Lịch phòng dạng Timeline / Tape Chart (Phòng x Ngày)
    [HttpGet("timeline")]
    public async Task<IActionResult> GetTimeline(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken)
    {
        DateTime start = (from ?? _clock.HotelToday).Date;
        DateTime end = (to ?? start.AddDays(14)).Date;
        var result = await _sender.Send(new GetBookingTimelineQuery(start, end), cancellationToken);
        return Ok(result);
    }

    // Lễ tân xác nhận đơn Pending -> Confirmed
    [HttpPut("{id:guid}/confirm")]
    public async Task<IActionResult> Confirm(Guid id, CancellationToken cancellationToken)
    {
        await _sender.Send(new ConfirmBookingCommand(id), cancellationToken);
        return NoContent();
    }

    // Lễ tân xác minh giao dịch đặt cọc VietQR (PendingVerification -> Verified + tự Confirm đơn Pending)
    [HttpPut("{id:guid}/payments/{paymentId:guid}/verify")]
    public async Task<IActionResult> VerifyPayment(
        Guid id,
        Guid paymentId,
        CancellationToken cancellationToken)
    {
        await _sender.Send(
            new VerifyBookingPaymentCommand(id, paymentId, _currentUser.UserName),
            cancellationToken);
        return NoContent();
    }

    public record RejectPaymentRequest(string? Reason = null);

    // Lễ tân từ chối giao dịch đặt cọc giả / chưa nhận được tiền
    [HttpPut("{id:guid}/payments/{paymentId:guid}/reject")]
    public async Task<IActionResult> RejectPayment(
        Guid id,
        Guid paymentId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RejectPaymentRequest? request = null,
        CancellationToken cancellationToken = default)
    {
        await _sender.Send(
            new RejectBookingPaymentCommand(id, paymentId, _currentUser.UserName, request?.Reason),
            cancellationToken);
        return NoContent();
    }

    [HttpPut("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(
        Guid id,
        [FromQuery] bool allowCancelWithPaidDeposit = false,
        CancellationToken cancellationToken = default)
    {
        await _sender.Send(
            new CancelBookingCommand(id, allowCancelWithPaidDeposit, _currentUser.UserName, _currentUser.Role),
            cancellationToken);
        return NoContent();
    }

    public record ExtendHoldRequest(int Minutes = 60, string? Note = null);

    [HttpPut("{id:guid}/extend-hold")]
    public async Task<IActionResult> ExtendHold(
        Guid id,
        [FromBody] ExtendHoldRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(new ExtendBookingHoldCommand(id, request.Minutes, request.Note), cancellationToken);
        return NoContent();
    }

    // 1. Tạo đơn đặt phòng mới tại quầy (Confirmed ngay)
    [HttpPost]
    public async Task<IActionResult> CreateBooking(
        [FromBody] CreateBookingCommand command,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(
            command with { IsPublicOnlineBooking = false },
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new
        {
            id = result.Id,
            bookingCode = result.BookingCode,
            totalAmount = result.TotalAmount,
            status = result.Status
        });
    }

    // 2. Khách nhận phòng (Check-in) kèm cập nhật giấy tờ tùy thân (CCCD / Hộ chiếu) nếu có
    public record CheckInRequest(
        IdentityType? IdentityType = null,
        string? IdentityNumber = null,
        string? Nationality = null,
        DateTime? DateOfBirth = null,
        bool AllowEarlyCheckIn = false,
        bool AllowLateCheckInOverride = false);

    [HttpPut("{id:guid}/check-in")]
    public async Task<IActionResult> CheckIn(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] CheckInRequest? request = null,
        CancellationToken cancellationToken = default)
    {
        await _sender.Send(
            new CheckInBookingCommand(
                id,
                request?.IdentityType,
                request?.IdentityNumber,
                request?.Nationality,
                request?.DateOfBirth,
                request?.AllowEarlyCheckIn ?? false,
                request?.AllowLateCheckInOverride ?? false),
            cancellationToken);
        return NoContent();
    }

    // 3. Khách trả phòng (Check-out) kèm phụ thu tại quầy và phương thức thanh toán phần còn lại (nếu có)
    public record CheckOutRequest(
        decimal AdditionalPosCharges = 0,
        PaymentMethod? PaymentMethod = null,
        string? TransactionRef = null,
        bool AllowUnpaidCheckOut = false);

    [HttpPut("{id:guid}/check-out")]
    public async Task<IActionResult> CheckOut(
        Guid id,
        [FromBody] CheckOutRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CheckOutBookingCommand(
            id,
            request.AdditionalPosCharges,
            request.PaymentMethod,
            _currentUser.UserName,
            request.TransactionRef,
            request.AllowUnpaidCheckOut,
            _currentUser.Role);
        await _sender.Send(command, cancellationToken);
        return NoContent();
    }

    // 4. Xem chi tiết Sổ cái Hóa đơn (Folio) và lịch sử Thanh toán của 1 đơn đặt phòng
    [HttpGet("{id:guid}/folio")]
    public async Task<IActionResult> GetFolio(Guid id, CancellationToken cancellationToken)
    {
        var folio = await _sender.Send(new GetBookingFolioQuery(id), cancellationToken);
        if (folio is null)
        {
            return NotFound(new { message = "Không tìm thấy sổ cái hóa đơn cho đơn đặt phòng này." });
        }

        return Ok(folio);
    }

    // 5. Thêm 1 dòng phí / giảm giá / điều chỉnh vào Sổ cái Folio
    public record AddFolioItemRequest(
        FolioItemType Type,
        string Description,
        decimal Amount,
        string? ReferenceCode = null);

    [HttpPost("{id:guid}/folio-items")]
    public async Task<IActionResult> AddFolioItem(
        Guid id,
        [FromBody] AddFolioItemRequest request,
        CancellationToken cancellationToken)
    {
        Guid itemId = await _sender.Send(
            new AddFolioItemCommand(
                id,
                request.Type,
                request.Description,
                request.Amount,
                request.ReferenceCode,
                _currentUser.UserName,
                _currentUser.Role),
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new { id = itemId });
    }

    // 6. Ghi nhận 1 giao dịch Đặt cọc / Thanh toán / Hoàn tiền (Payment)
    public record RecordPaymentRequest(
        decimal Amount,
        PaymentMethod Method,
        PaymentType Type = PaymentType.Settlement,
        string? Note = null,
        string? TransactionRef = null);

    [HttpPost("{id:guid}/payments")]
    public async Task<IActionResult> RecordPayment(
        Guid id,
        [FromBody] RecordPaymentRequest request,
        CancellationToken cancellationToken)
    {
        Guid paymentId = await _sender.Send(
            new RecordPaymentCommand(
                id,
                request.Amount,
                request.Method,
                request.Type,
                _currentUser.UserName,
                request.Note,
                request.TransactionRef),
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new { id = paymentId });
    }

    // 7. Đổi phòng (Room Move / Upgrade / Downgrade)
    public record ChangeRoomRequest(
        Guid NewRoomId,
        string? Reason = null,
        bool ApplyPriceDifference = true);

    [HttpPut("{id:guid}/change-room")]
    public async Task<IActionResult> ChangeRoom(
        Guid id,
        [FromBody] ChangeRoomRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(
            new ChangeRoomCommand(
                id,
                request.NewRoomId,
                request.Reason,
                request.ApplyPriceDifference,
                _currentUser.UserName),
            cancellationToken);
        return NoContent();
    }

    // 8. Gia hạn ngày lưu trú (Extend Stay)
    public record ExtendStayRequest(DateTime NewCheckOutDate);

    [HttpPut("{id:guid}/extend-stay")]
    public async Task<IActionResult> ExtendStay(
        Guid id,
        [FromBody] ExtendStayRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(
            new ExtendStayCommand(id, request.NewCheckOutDate, _currentUser.UserName),
            cancellationToken);
        return NoContent();
    }

    // 9. Trả phòng sớm (Early Check-out) giải phóng lịch phòng & điều chỉnh Folio
    public record EarlyCheckOutRequest(
        DateTime ActualCheckOutDate,
        decimal PenaltyAmount = 0,
        PaymentMethod? PaymentMethod = null,
        string? TransactionRef = null,
        bool AllowUnpaidCheckOut = false);

    [HttpPut("{id:guid}/early-check-out")]
    public async Task<IActionResult> EarlyCheckOut(
        Guid id,
        [FromBody] EarlyCheckOutRequest request,
        CancellationToken cancellationToken)
    {
        await _sender.Send(
            new EarlyCheckOutCommand(
                id,
                request.ActualCheckOutDate,
                request.PenaltyAmount,
                request.PaymentMethod,
                _currentUser.UserName,
                request.TransactionRef,
                request.AllowUnpaidCheckOut,
                _currentUser.Role),
            cancellationToken);
        return NoContent();
    }
}
