using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class BookingReadRepository : IBookingReadRepository
{
    private readonly HotelDbContext _context;

    public BookingReadRepository(HotelDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<BookingSummaryDto>> GetBookingsAsync(
        int? status,
        string? keyword,
        CancellationToken cancellationToken = default)
    {
        // Dùng LEFT JOIN với Rooms/RoomTypes IgnoreQueryFilters() để xóa mềm phòng không làm mất lịch sử đơn đặt phòng
        var query =
            from b in _context.Bookings.AsNoTracking()
            join g in _context.Guests.IgnoreQueryFilters().AsNoTracking() on b.GuestId equals g.Id into guestJoin
            from g in guestJoin.DefaultIfEmpty()
            join r in _context.Rooms.IgnoreQueryFilters().AsNoTracking() on b.RoomId equals r.Id into roomJoin
            from r in roomJoin.DefaultIfEmpty()
            join rt in _context.RoomTypes.IgnoreQueryFilters().AsNoTracking()
                on (r != null ? r.RoomTypeId : Guid.Empty) equals rt.Id into roomTypeJoin
            from rt in roomTypeJoin.DefaultIfEmpty()
            select new { Booking = b, Guest = g, Room = r, RoomType = rt };

        if (status.HasValue)
        {
            var bookingStatus = (BookingStatus)status.Value;
            query = query.Where(x => x.Booking.Status == bookingStatus);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            string kw = keyword.Trim().ToLower();
            query = query.Where(x =>
                x.Booking.BookingCode.ToLower().Contains(kw) ||
                x.Booking.GuestName.ToLower().Contains(kw) ||
                x.Booking.GuestPhone.ToLower().Contains(kw) ||
                (x.Room != null && x.Room.RoomNumber.ToLower().Contains(kw)));
        }

        return await query
            .OrderByDescending(x => x.Booking.CreatedAt)
            .Select(x => new BookingSummaryDto
            {
                Id = x.Booking.Id,
                BookingCode = x.Booking.BookingCode,
                RoomId = x.Booking.RoomId,
                RoomNumber = x.Room != null ? x.Room.RoomNumber : string.Empty,
                Floor = x.Room != null ? x.Room.Floor : 0,
                RoomTypeName = x.RoomType != null ? x.RoomType.Name : string.Empty,
                GuestId = x.Booking.GuestId,
                GuestName = x.Booking.GuestName,
                GuestPhone = x.Booking.GuestPhone,
                GuestEmail = x.Guest != null ? x.Guest.Email : null,
                GuestIdentityType = x.Guest != null ? x.Guest.IdentityType : null,
                GuestIdentityNumber = x.Guest != null ? x.Guest.IdentityNumber : null,
                GuestNationality = x.Guest != null ? x.Guest.Nationality : null,
                GuestIsVip = x.Guest != null && x.Guest.IsVip,
                Adults = x.Booking.Adults,
                Children = x.Booking.Children,
                SpecialRequests = x.Booking.SpecialRequests,
                CheckInDate = x.Booking.CheckInDate,
                CheckOutDate = x.Booking.CheckOutDate,
                PricePerNight = x.Booking.PricePerNight,
                PosCharges = x.Booking.PosCharges,
                TotalAmount = x.Booking.TotalAmount,
                PaidAmount = x.Booking.PaidAmount,
                PendingDepositAmount = _context.Payments
                    .Where(p => p.BookingId == x.Booking.Id && p.Status == PaymentStatus.PendingVerification)
                    .Sum(p => (decimal?)p.Amount) ?? 0m,
                Status = x.Booking.Status,
                CreatedAt = x.Booking.CreatedAt,
                CheckInDeadlineUtc = x.Booking.CheckInDeadlineUtc,
                HoldExtensionMinutes = x.Booking.HoldExtensionMinutes,
                HoldNote = x.Booking.HoldNote
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<PublicBookingLookupDto?> LookupPublicBookingAsync(
        string bookingCodeOrId,
        string guestPhone,
        CancellationToken cancellationToken = default)
    {
        var normalizedCode = bookingCodeOrId.Trim();
        var normalizedInputPhone = Guest.NormalizePhone(guestPhone);

        if (string.IsNullOrWhiteSpace(normalizedCode) || string.IsNullOrWhiteSpace(normalizedInputPhone))
        {
            return null;
        }

        var query =
            from b in _context.Bookings.AsNoTracking()
            join r in _context.Rooms.IgnoreQueryFilters().AsNoTracking() on b.RoomId equals r.Id into roomJoin
            from r in roomJoin.DefaultIfEmpty()
            join rt in _context.RoomTypes.IgnoreQueryFilters().AsNoTracking()
                on (r != null ? r.RoomTypeId : Guid.Empty) equals rt.Id into roomTypeJoin
            from rt in roomTypeJoin.DefaultIfEmpty()
            select new
            {
                Booking = b,
                RoomNumber = r != null ? r.RoomNumber : string.Empty,
                RoomTypeName = rt != null ? rt.Name : string.Empty,
                PendingDepositAmount = _context.Payments
                    .Where(p => p.BookingId == b.Id && p.Status == PaymentStatus.PendingVerification)
                    .Sum(p => (decimal?)p.Amount) ?? 0m
            };

        string upperCode = normalizedCode.ToUpper();
        var candidates = Guid.TryParse(normalizedCode, out var parsedId)
            ? await query
                .Where(x => x.Booking.Id == parsedId || x.Booking.BookingCode.ToUpper() == upperCode)
                .ToListAsync(cancellationToken)
            : await query
                .Where(x => x.Booking.BookingCode.ToUpper() == upperCode)
                .ToListAsync(cancellationToken);

        var matched = candidates.FirstOrDefault(x =>
            Guest.NormalizePhone(x.Booking.GuestPhone) == normalizedInputPhone);

        if (matched is null)
        {
            return null;
        }

        return new PublicBookingLookupDto
        {
            Id = matched.Booking.Id,
            BookingCode = matched.Booking.BookingCode,
            RoomNumber = matched.RoomNumber,
            RoomTypeName = matched.RoomTypeName,
            GuestName = matched.Booking.GuestName,
            MaskedPhone = MaskPhone(matched.Booking.GuestPhone),
            CheckInDate = matched.Booking.CheckInDate,
            CheckOutDate = matched.Booking.CheckOutDate,
            PricePerNight = matched.Booking.PricePerNight,
            PosCharges = matched.Booking.PosCharges,
            TotalAmount = matched.Booking.TotalAmount,
            PaidAmount = matched.Booking.PaidAmount,
            PendingDepositAmount = matched.PendingDepositAmount,
            Status = matched.Booking.Status,
            CreatedAt = matched.Booking.CreatedAt,
            CheckInDeadlineUtc = matched.Booking.CheckInDeadlineUtc,
            HoldExtensionMinutes = matched.Booking.HoldExtensionMinutes,
            HoldNote = matched.Booking.HoldNote
        };
    }

    public async Task<IReadOnlyList<BookingTimelineItemDto>> GetTimelineAsync(
        DateTime fromDate,
        DateTime toDate,
        CancellationToken cancellationToken = default)
    {
        DateTime from = DateTime.SpecifyKind(fromDate.Date, DateTimeKind.Utc);
        DateTime to = DateTime.SpecifyKind(toDate.Date, DateTimeKind.Utc);

        var rows = await _context.Bookings
            .AsNoTracking()
            .Where(b =>
                b.Status != BookingStatus.Cancelled
                && b.Status != BookingStatus.NoShow
                && b.CheckInDate < to
                && b.CheckOutDate > from)
            .OrderBy(b => b.CheckInDate)
            .Select(b => new
            {
                b.Id,
                b.BookingCode,
                b.RoomId,
                b.GuestName,
                b.GuestPhone,
                b.CheckInDate,
                b.CheckOutDate,
                b.Status,
                b.TotalAmount,
                b.PaidAmount,
                PendingDepositAmount = _context.Payments
                    .Where(p => p.BookingId == b.Id && p.Status == PaymentStatus.PendingVerification)
                    .Sum(p => (decimal?)p.Amount) ?? 0m
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(b => new BookingTimelineItemDto(
                b.Id,
                b.BookingCode,
                b.RoomId,
                b.GuestName,
                b.GuestPhone,
                b.CheckInDate,
                b.CheckOutDate,
                b.Status,
                b.Status.ToString(),
                b.TotalAmount,
                b.PaidAmount,
                b.PendingDepositAmount,
                b.TotalAmount - b.PaidAmount))
            .ToList()
            .AsReadOnly();
    }

    private static string MaskPhone(string phone)
    {
        var trimmed = phone.Trim();
        if (trimmed.Length <= 4)
        {
            return "****";
        }
        return new string('*', trimmed.Length - 4) + trimmed[^4..];
    }
}
