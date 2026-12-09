using Hotel.Domain.Entities;
using Hotel.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence.Repositories;

public class AuditLogRepository : GenericRepository<AuditLog>, IAuditLogRepository
{
    public AuditLogRepository(HotelDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<AuditLog>> SearchAsync(
        string? action = null,
        string? keyword = null,
        DateTime? fromUtc = null,
        DateTime? toUtc = null,
        int limit = 100,
        CancellationToken cancellationToken = default)
    {
        var query = _dbSet.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(action))
        {
            string normalizedAction = action.Trim();
            query = query.Where(x => x.Action == normalizedAction);
        }

        if (fromUtc.HasValue)
        {
            DateTime start = DateTime.SpecifyKind(fromUtc.Value, DateTimeKind.Utc);
            query = query.Where(x => x.OccurredAtUtc >= start);
        }

        if (toUtc.HasValue)
        {
            DateTime end = DateTime.SpecifyKind(toUtc.Value, DateTimeKind.Utc);
            query = query.Where(x => x.OccurredAtUtc <= end);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            string kw = keyword.Trim();
            query = query.Where(x =>
                x.ActorName.Contains(kw) ||
                x.EntityId.Contains(kw) ||
                x.Summary.Contains(kw) ||
                x.Action.Contains(kw));
        }

        return await query
            .OrderByDescending(x => x.OccurredAtUtc)
            .Take(Math.Clamp(limit, 1, 200))
            .ToListAsync(cancellationToken);
    }
}
