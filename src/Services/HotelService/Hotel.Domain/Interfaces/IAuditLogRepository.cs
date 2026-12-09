using Hotel.Domain.Entities;

namespace Hotel.Domain.Interfaces
{
    public interface IAuditLogRepository : IGenericRepository<AuditLog>
    {
        Task<IReadOnlyList<AuditLog>> SearchAsync(
            string? action = null,
            string? keyword = null,
            DateTime? fromUtc = null,
            DateTime? toUtc = null,
            int limit = 100,
            CancellationToken cancellationToken = default);
    }
}
