using Hotel.Application.Common.Interfaces;
using Hotel.Application.DTOs;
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
        var query = _context.Bookings
            .AsNoTracking()
            .Include(b => b.Room)
                .ThenInclude(r => r!.RoomType)
            .AsQueryable();

        if (status.HasValue)
        {
            var bookingStatus = (BookingStatus)status.Value;
            query = query.Where(b => b.Status == bookingStatus);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            string kw = keyword.Trim().ToLower();
            query = query.Where(b =>
                b.BookingCode.ToLower().Contains(kw) ||
                b.GuestName.ToLower().Contains(kw) ||
                b.GuestPhone.ToLower().Contains(kw) ||
                (b.Room != null && b.Room.RoomNumber.ToLower().Contains(kw)));
        }

        return await query
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                BookingCode = b.BookingCode,
                RoomId = b.RoomId,
                RoomNumber = b.Room != null ? b.Room.RoomNumber : string.Empty,
                Floor = b.Room != null ? b.Room.floor : 0,
                RoomTypeName = b.Room != null && b.Room.RoomType != null ? b.Room.RoomType.Name : string.Empty,
                GuestName = b.GuestName,
                GuestPhone = b.GuestPhone,
                CheckInDate = b.CheckInDate,
                CheckOutDate = b.CheckOutDate,
                PricePerNight = b.PricePerNight,
                PosCharges = b.PosCharges,
                TotalAmount = b.TotalAmount,
                Status = b.Status,
                CreatedAt = b.CreatedAt,
                CheckInDeadlineUtc = b.CheckInDeadlineUtc,
                HoldExtensionMinutes = b.HoldExtensionMinutes,
                HoldNote = b.HoldNote
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<PublicBookingLookupDto?> LookupPublicBookingAsync(
        string bookingCodeOrId,
        string guestPhone,
        CancellationToken cancellationToken = default)
    {
        var normalizedCode = bookingCodeOrId.Trim();
        var normalizedInputPhone = NormalizePhone(guestPhone);

        if (string.IsNullOrWhiteSpace(normalizedCode) || string.IsNullOrWhiteSpace(normalizedInputPhone))
        {
            return null;
        }

        var query = _context.Bookings
            .AsNoTracking()
            .Include(b => b.Room)
                .ThenInclude(r => r!.RoomType);

        var candidates = Guid.TryParse(normalizedCode, out var parsedId)
            ? await query
                .Where(b => b.Id == parsedId || b.BookingCode == normalizedCode.ToUpper())
                .ToListAsync(cancellationToken)
            : await query
                .Where(b => b.BookingCode.ToUpper() == normalizedCode.ToUpper())
                .ToListAsync(cancellationToken);

        var matched = candidates.FirstOrDefault(b =>
            NormalizePhone(b.GuestPhone) == normalizedInputPhone);

        if (matched is null)
        {
            return null;
        }

        return new PublicBookingLookupDto
        {
            Id = matched.Id,
            BookingCode = matched.BookingCode,
            RoomNumber = matched.Room?.RoomNumber ?? string.Empty,
            RoomTypeName = matched.Room?.RoomType?.Name ?? string.Empty,
            GuestName = matched.GuestName,
            MaskedPhone = MaskPhone(matched.GuestPhone),
            CheckInDate = matched.CheckInDate,
            CheckOutDate = matched.CheckOutDate,
            PricePerNight = matched.PricePerNight,
            PosCharges = matched.PosCharges,
            TotalAmount = matched.TotalAmount,
            Status = matched.Status,
            CreatedAt = matched.CreatedAt,
            CheckInDeadlineUtc = matched.CheckInDeadlineUtc,
            HoldExtensionMinutes = matched.HoldExtensionMinutes,
            HoldNote = matched.HoldNote
        };
    }

    private static string NormalizePhone(string phone)
    {
        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("84") && digits.Length >= 10)
        {
            return "0" + digits[2..];
        }
        return digits;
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