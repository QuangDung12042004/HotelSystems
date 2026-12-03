using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IGuestRepository : IGenericRepository<Guest>
    {
        Task<Guest?> GetByPhoneAsync(string phone, CancellationToken cancellationToken = default);
        Task<Guest?> GetByIdentityNumberAsync(string identityNumber, CancellationToken cancellationToken = default);
        Task<IReadOnlyList<Guest>> SearchAsync(string? keyword, CancellationToken cancellationToken = default);
        Task<Guest?> GetWithBookingsAsync(Guid id, CancellationToken cancellationToken = default);
    }
}
