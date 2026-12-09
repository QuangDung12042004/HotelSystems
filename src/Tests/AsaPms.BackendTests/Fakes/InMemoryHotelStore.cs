using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Common;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Interfaces;

namespace AsaPms.BackendTests.Fakes;

public class InMemoryGenericRepository<T> : IGenericRepository<T> where T : BaseEntity
{
    protected readonly List<T> Items = new();

    public Task<T?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => Task.FromResult(Items.FirstOrDefault(x => x.Id == id && !x.IsDeleted));

    public Task<IReadOnlyList<T>> GetAllAsync(CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<T>>(Items.Where(x => !x.IsDeleted).ToList());

    public Task AddAsync(T entity, CancellationToken cancellationToken = default)
    {
        Items.Add(entity);
        return Task.CompletedTask;
    }

    public void Update(T entity)
    {
        if (!Items.Contains(entity))
        {
            Items.Add(entity);
        }
    }

    public void Remove(T entity)
    {
        entity.SoftDelete();
    }

    public IReadOnlyList<T> RawAll => Items;
}

public class InMemoryRoomTypeRepository : InMemoryGenericRepository<RoomType>, IRoomTypeRepository
{
    public Task<bool> IsCodeExistsAsync(
        string code,
        CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        bool exists = Items.Any(rt =>
            !rt.IsDeleted &&
            string.Equals(rt.Code, normalized, StringComparison.OrdinalIgnoreCase));
        return Task.FromResult(exists);
    }
}

public class InMemoryRoomRepository : InMemoryGenericRepository<Room>, IRoomRepository
{
    public Task<bool> IsRoomNumberExistsAsync(string roomNumber, CancellationToken cancellationToken = default)
    {
        string normalized = roomNumber.Trim();
        bool exists = Items.Any(r =>
            !r.IsDeleted &&
            string.Equals(r.RoomNumber, normalized, StringComparison.OrdinalIgnoreCase));
        return Task.FromResult(exists);
    }
}

public class InMemoryBookingRepository : InMemoryGenericRepository<Booking>, IBookingRepository
{
    public List<List<Guid>> LockedRoomBatches { get; } = new();

    private static bool IsActiveReservation(Booking b) =>
        !b.IsDeleted &&
        (b.Status == BookingStatus.Pending ||
         b.Status == BookingStatus.Confirmed ||
         b.Status == BookingStatus.CheckedIn);

    public Task<bool> HasOverlappingBookingAsync(
        Guid roomId,
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default,
        Guid? excludeBookingId = null)
    {
        DateTime normalizedIn = checkInDate.Date;
        DateTime normalizedOut = checkOutDate.Date;
        bool overlaps = Items.Any(b =>
            b.RoomId == roomId &&
            (!excludeBookingId.HasValue || b.Id != excludeBookingId.Value) &&
            IsActiveReservation(b) &&
            b.CheckInDate < normalizedOut &&
            b.CheckOutDate > normalizedIn);
        return Task.FromResult(overlaps);
    }

    public Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        DateTime normalizedIn = checkInDate.Date;
        DateTime normalizedOut = checkOutDate.Date;
        var ids = Items
            .Where(b => IsActiveReservation(b) && b.CheckInDate < normalizedOut && b.CheckOutDate > normalizedIn)
            .Select(b => b.RoomId)
            .ToHashSet();
        return Task.FromResult(ids);
    }

    public Task<Booking?> GetWithFolioAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var booking = Items.FirstOrDefault(b => !b.IsDeleted && b.Id == id);
        return Task.FromResult(booking);
    }

    public Task<Booking?> GetByCodeWithFolioAsync(string bookingCode, CancellationToken cancellationToken = default)
    {
        string normalized = bookingCode.Trim().ToUpperInvariant();
        var booking = Items.FirstOrDefault(b => !b.IsDeleted && b.BookingCode == normalized);
        return Task.FromResult(booking);
    }

    public Task LockRoomsForBookingAsync(
        IEnumerable<Guid> roomIds,
        CancellationToken cancellationToken = default)
    {
        var sorted = roomIds
            .Where(id => id != Guid.Empty)
            .Distinct()
            .OrderBy(id => id)
            .ToList();
        LockedRoomBatches.Add(sorted);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<Booking>> GetExpiredUnpaidBookingsAsync(
        DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Booking> result = Items
            .Where(b =>
                !b.IsDeleted &&
                (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Pending) &&
                b.CheckInDeadlineUtc <= nowUtc &&
                b.PaidAmount <= 0m &&
                !b.Payments.Any(p => !p.IsDeleted && p.Status == PaymentStatus.PendingVerification))
            .ToList();
        return Task.FromResult(result);
    }
}

public class InMemoryGuestRepository : InMemoryGenericRepository<Guest>, IGuestRepository
{
    private readonly InMemoryBookingRepository? _bookingRepo;
    private readonly InMemoryRoomRepository? _roomRepo;
    private readonly InMemoryRoomTypeRepository? _roomTypeRepo;

    public InMemoryGuestRepository(
        InMemoryBookingRepository? bookingRepo = null,
        InMemoryRoomRepository? roomRepo = null,
        InMemoryRoomTypeRepository? roomTypeRepo = null)
    {
        _bookingRepo = bookingRepo;
        _roomRepo = roomRepo;
        _roomTypeRepo = roomTypeRepo;
    }

    public Task<Guest?> GetByPhoneAsync(string phone, CancellationToken cancellationToken = default)
    {
        string normalized = Guest.NormalizePhone(phone);
        var guest = Items.FirstOrDefault(g => !g.IsDeleted && g.Phone == normalized);
        return Task.FromResult(guest);
    }

    public Task<Guest?> GetByIdentityNumberAsync(string identityNumber, CancellationToken cancellationToken = default)
    {
        string normalized = identityNumber.Trim().ToUpperInvariant();
        var guest = Items.FirstOrDefault(g => !g.IsDeleted && g.IdentityNumber == normalized);
        return Task.FromResult(guest);
    }

    public Task<IReadOnlyList<Guest>> SearchAsync(string? keyword, CancellationToken cancellationToken = default)
    {
        IEnumerable<Guest> query = Items.Where(g => !g.IsDeleted);
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            string kw = keyword.Trim().ToLowerInvariant();
            query = query.Where(g =>
                g.FullName.ToLowerInvariant().Contains(kw) ||
                g.Phone.ToLowerInvariant().Contains(kw) ||
                (g.Email != null && g.Email.ToLowerInvariant().Contains(kw)) ||
                (g.IdentityNumber != null && g.IdentityNumber.ToLowerInvariant().Contains(kw)));
        }

        IReadOnlyList<Guest> result = query
            .OrderByDescending(g => g.IsVip)
            .ThenByDescending(g => g.CreatedAt)
            .ToList();
        return Task.FromResult(result);
    }

    public Task<Guest?> GetWithBookingsAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var guest = Items.FirstOrDefault(g => !g.IsDeleted && g.Id == id);
        if (guest is not null && _bookingRepo is not null)
        {
            var backingField = typeof(Guest).GetField(
                "_bookings",
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);

            if (backingField?.GetValue(guest) is List<Booking> list)
            {
                list.Clear();
                foreach (var b in _bookingRepo.RawAll.Where(x => !x.IsDeleted && x.GuestId == guest.Id))
                {
                    if (_roomRepo is not null)
                    {
                        var room = _roomRepo.RawAll.FirstOrDefault(r => r.Id == b.RoomId);
                        if (room is not null && _roomTypeRepo is not null)
                        {
                            var rt = _roomTypeRepo.RawAll.FirstOrDefault(t => t.Id == room.RoomTypeId);
                            typeof(Room).GetProperty(nameof(Room.RoomType))?.SetValue(room, rt);
                        }
                        typeof(Booking).GetProperty(nameof(Booking.Room))?.SetValue(b, room);
                    }
                    list.Add(b);
                }
            }
        }
        return Task.FromResult(guest);
    }
}

public class InMemoryUserRepository : InMemoryGenericRepository<AppUser>, IUserRepository
{
    public Task<AppUser?> GetByUserNameAsync(string userName, CancellationToken cancellationToken = default)
    {
        string normalized = userName.Trim().ToLowerInvariant();
        var user = Items.FirstOrDefault(u => !u.IsDeleted && u.UserName == normalized);
        return Task.FromResult(user);
    }

    public Task<bool> IsUsernameExistsAsync(string userName, CancellationToken cancellationToken = default)
    {
        string normalized = userName.Trim().ToLowerInvariant();
        bool exists = Items.Any(u => !u.IsDeleted && u.UserName == normalized);
        return Task.FromResult(exists);
    }
}

public class InMemoryRefreshTokenRepository : InMemoryGenericRepository<RefreshToken>, IRefreshTokenRepository
{
    private readonly InMemoryUserRepository _users;

    public InMemoryRefreshTokenRepository(InMemoryUserRepository users)
    {
        _users = users;
    }

    public Task<RefreshToken?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
    {
        string normalized = tokenHash.Trim();
        var token = Items.FirstOrDefault(r => !r.IsDeleted && r.TokenHash == normalized);
        if (token is not null)
        {
            var user = _users.RawAll.FirstOrDefault(u => !u.IsDeleted && u.Id == token.UserId);
            typeof(RefreshToken).GetProperty(nameof(RefreshToken.User))?.SetValue(token, user);
        }
        return Task.FromResult(token);
    }

    public Task RevokeAllForUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        foreach (var token in Items.Where(r => !r.IsDeleted && r.UserId == userId && r.RevokedAtUtc == null))
        {
            token.Revoke();
        }
        return Task.CompletedTask;
    }
}

public class InMemoryEmailService : IEmailService
{
    public List<EmailMessage> SentEmails { get; } = new();

    public ValueTask QueueEmailAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        if (!string.IsNullOrWhiteSpace(message.ToEmail))
        {
            SentEmails.Add(message);
        }
        return ValueTask.CompletedTask;
    }
}

public class InMemoryAuditLogRepository : InMemoryGenericRepository<AuditLog>, IAuditLogRepository
{
    public Task<IReadOnlyList<AuditLog>> SearchAsync(
        string? action = null,
        string? keyword = null,
        DateTime? fromUtc = null,
        DateTime? toUtc = null,
        int limit = 100,
        CancellationToken cancellationToken = default)
    {
        var query = Items.Where(x => !x.IsDeleted);
        if (!string.IsNullOrWhiteSpace(action))
        {
            string a = action.Trim();
            query = query.Where(x => x.Action == a);
        }
        if (fromUtc.HasValue) query = query.Where(x => x.OccurredAtUtc >= fromUtc.Value);
        if (toUtc.HasValue) query = query.Where(x => x.OccurredAtUtc <= toUtc.Value);
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            string kw = keyword.Trim();
            query = query.Where(x =>
                x.ActorName.Contains(kw, StringComparison.OrdinalIgnoreCase) ||
                x.EntityId.Contains(kw, StringComparison.OrdinalIgnoreCase) ||
                x.Summary.Contains(kw, StringComparison.OrdinalIgnoreCase));
        }

        return Task.FromResult<IReadOnlyList<AuditLog>>(
            query.OrderByDescending(x => x.OccurredAtUtc).Take(Math.Clamp(limit, 1, 200)).ToList());
    }
}

public class InMemoryPromoCodeRepository : InMemoryGenericRepository<PromoCode>, IPromoCodeRepository
{
    public Task<PromoCode?> GetByCodeAsync(string code, CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        return Task.FromResult(Items.FirstOrDefault(p => !p.IsDeleted && p.Code == normalized));
    }

    public Task<bool> IsCodeExistsAsync(string code, CancellationToken cancellationToken = default)
    {
        string normalized = code.Trim().ToUpperInvariant();
        return Task.FromResult(Items.Any(p => !p.IsDeleted && p.Code == normalized));
    }
}

public class InMemoryWebhookIdempotencyStore : IWebhookIdempotencyStore
{
    private readonly HashSet<string> _keys = new(StringComparer.OrdinalIgnoreCase);

    public Task<bool> ExistsAsync(string provider, string externalTransactionId, CancellationToken cancellationToken = default)
        => Task.FromResult(_keys.Contains($"{provider.Trim()}::{externalTransactionId.Trim()}"));

    public Task RecordAsync(
        string provider,
        string externalTransactionId,
        string? bookingCode,
        decimal amount,
        string? rawContent,
        DateTime processedAtUtc,
        CancellationToken cancellationToken = default)
    {
        _keys.Add($"{provider.Trim()}::{externalTransactionId.Trim()}");
        return Task.CompletedTask;
    }
}

public class TestPricingService : IPricingService
{
    public decimal WeekendSurchargePercent { get; }

    public TestPricingService(decimal weekendSurchargePercent = 0m)
    {
        WeekendSurchargePercent = weekendSurchargePercent;
    }

    public StayPricingBreakdown CalculateStayPricing(decimal basePricePerNight, DateTime checkInDate, DateTime checkOutDate)
    {
        DateTime start = checkInDate.Date;
        DateTime end = checkOutDate.Date;
        int totalNights = Math.Max(1, (end - start).Days);
        int weekendNights = 0;

        for (int i = 0; i < totalNights; i++)
        {
            DayOfWeek dow = start.AddDays(i).DayOfWeek;
            if (dow is DayOfWeek.Friday or DayOfWeek.Saturday)
            {
                weekendNights++;
            }
        }

        decimal baseRoomTotal = totalNights * basePricePerNight;
        decimal surcharge = (WeekendSurchargePercent > 0m && weekendNights > 0)
            ? Math.Round(weekendNights * basePricePerNight * (WeekendSurchargePercent / 100m), 0, MidpointRounding.AwayFromZero)
            : 0m;

        return new StayPricingBreakdown(totalNights, weekendNights, basePricePerNight, baseRoomTotal, WeekendSurchargePercent, surcharge, baseRoomTotal + surcharge);
    }
}

public class InMemoryUnitOfWork : IUnitOfWork
{
    private readonly InMemoryRoomTypeRepository _roomTypes = new();
    private readonly InMemoryRoomRepository _rooms = new();
    private readonly InMemoryBookingRepository _bookings = new();
    private readonly InMemoryGuestRepository _guests;
    private readonly InMemoryUserRepository _users = new();
    private readonly InMemoryRefreshTokenRepository _refreshTokens;
    private readonly InMemoryAuditLogRepository _auditLogs = new();
    private readonly InMemoryPromoCodeRepository _promoCodes = new();

    public InMemoryUnitOfWork()
    {
        _guests = new InMemoryGuestRepository(_bookings, _rooms, _roomTypes);
        _refreshTokens = new InMemoryRefreshTokenRepository(_users);
    }

    public IRoomTypeRepository RoomTypes => _roomTypes;
    public IRoomRepository Rooms => _rooms;
    public IBookingRepository Bookings => _bookings;
    public IGuestRepository Guests => _guests;
    public IUserRepository Users => _users;
    public IRefreshTokenRepository RefreshTokens => _refreshTokens;
    public IAuditLogRepository AuditLogs => _auditLogs;
    public IPromoCodeRepository PromoCodes => _promoCodes;

    public InMemoryBookingRepository BookingStore => _bookings;
    public InMemoryAuditLogRepository AuditLogStore => _auditLogs;
    public InMemoryPromoCodeRepository PromoCodeStore => _promoCodes;

    public int SaveChangesCount { get; private set; }
    public int BeginTxCount { get; private set; }
    public int CommitTxCount { get; private set; }
    public int RollbackTxCount { get; private set; }

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        SaveChangesCount++;
        return Task.FromResult(1);
    }

    public Task BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        BeginTxCount++;
        return Task.CompletedTask;
    }

    public Task CommitTransactionAsync(CancellationToken cancellationToken = default)
    {
        CommitTxCount++;
        return Task.CompletedTask;
    }

    public Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
    {
        RollbackTxCount++;
        return Task.CompletedTask;
    }

    public void Dispose() { }
}
