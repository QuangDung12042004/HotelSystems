using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class AuditLog : BaseEntity
    {
        public string ActorName { get; private set; } = string.Empty;
        public string ActorRole { get; private set; } = string.Empty;
        public string Action { get; private set; } = string.Empty;
        public string EntityType { get; private set; } = string.Empty;
        public string EntityId { get; private set; } = string.Empty;
        public string Summary { get; private set; } = string.Empty;
        public string? MetadataJson { get; private set; }
        public DateTime OccurredAtUtc { get; private set; }

        private AuditLog() { }

        public AuditLog(
            string? actorName,
            string? actorRole,
            string action,
            string entityType,
            string entityId,
            string summary,
            string? metadataJson = null,
            DateTime? occurredAtUtc = null)
        {
            if (string.IsNullOrWhiteSpace(action))
                throw new DomainException("Hành động kiểm toán (Action) không được để trống.");
            if (string.IsNullOrWhiteSpace(entityType))
                throw new DomainException("Loại đối tượng kiểm toán (EntityType) không được để trống.");
            if (string.IsNullOrWhiteSpace(entityId))
                throw new DomainException("Mã đối tượng kiểm toán (EntityId) không được để trống.");
            if (string.IsNullOrWhiteSpace(summary))
                throw new DomainException("Mô tả kiểm toán (Summary) không được để trống.");

            ActorName = Truncate(string.IsNullOrWhiteSpace(actorName) ? "System" : actorName.Trim(), 100)!;
            ActorRole = Truncate(string.IsNullOrWhiteSpace(actorRole) ? "System" : actorRole.Trim(), 50)!;
            Action = Truncate(action.Trim(), 80)!;
            EntityType = Truncate(entityType.Trim(), 50)!;
            EntityId = Truncate(entityId.Trim(), 80)!;
            Summary = Truncate(summary.Trim(), 500)!;
            MetadataJson = string.IsNullOrWhiteSpace(metadataJson) ? null : Truncate(metadataJson.Trim(), 2000);
            OccurredAtUtc = occurredAtUtc.HasValue
                ? DateTime.SpecifyKind(occurredAtUtc.Value, DateTimeKind.Utc)
                : DateTime.UtcNow;
        }

        private static string? Truncate(string? value, int maxLength)
        {
            if (value is null) return null;
            return value.Length <= maxLength ? value : value[..maxLength];
        }
    }
}
