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

    public Task<Room?> GetByRoomNumberAsync(string roomNumber, CancellationToken cancellationToken = default)
    {
        string normalized = roomNumber.Trim();
        var room = Items.FirstOrDefault(r =>
            !r.IsDeleted &&
            string.Equals(r.RoomNumber, normalized, StringComparison.OrdinalIgnoreCase));
        return Task.FromResult(room);
    }
}

public class InMemoryBookingRepository : InMemoryGenericRepository<Booking>, IBookingRepository
{
    private static bool IsActiveReservation(Booking b) =>
        !b.IsDeleted &&
        (b.Status == BookingStatus.Pending ||
         b.Status == BookingStatus.Confirmed ||
         b.Status == BookingStatus.CheckedIn);

    public Task<bool> HasOverlappingBookingAsync(
        Guid roomId,
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        bool overlaps = Items.Any(b =>
            b.RoomId == roomId &&
            IsActiveReservation(b) &&
            b.CheckInDate < checkOutDate &&
            b.CheckOutDate > checkInDate);
        return Task.FromResult(overlaps);
    }

    public Task<HashSet<Guid>> GetOverlappingRoomIdsAsync(
        DateTime checkInDate,
        DateTime checkOutDate,
        CancellationToken cancellationToken = default)
    {
        var ids = Items
            .Where(b => IsActiveReservation(b) && b.CheckInDate < checkOutDate && b.CheckOutDate > checkInDate)
            .Select(b => b.RoomId)
            .ToHashSet();
        return Task.FromResult(ids);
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

public class InMemoryUnitOfWork : IUnitOfWork
{
    public IGenericRepository<RoomType> RoomTypes { get; } = new InMemoryGenericRepository<RoomType>();
    public IRoomRepository Rooms { get; } = new InMemoryRoomRepository();
    public IBookingRepository Bookings { get; } = new InMemoryBookingRepository();
    public IUserRepository Users { get; } = new InMemoryUserRepository();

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
