using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IUnitOfWork : IDisposable
    {
        IRoomTypeRepository RoomTypes { get; }
        IRoomRepository Rooms { get; }
        IBookingRepository Bookings { get; }
        IGuestRepository Guests { get; }
        IUserRepository Users { get; }
        IRefreshTokenRepository RefreshTokens { get; }
        IAuditLogRepository AuditLogs { get; }
        IPromoCodeRepository PromoCodes { get; }

        Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
        Task BeginTransactionAsync(CancellationToken cancellationToken = default);
        Task CommitTransactionAsync(CancellationToken cancellationToken = default);
        Task RollbackTransactionAsync(CancellationToken cancellationToken = default);
    }
}
