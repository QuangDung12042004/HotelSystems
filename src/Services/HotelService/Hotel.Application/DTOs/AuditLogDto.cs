namespace Hotel.Application.DTOs;

public record AuditLogDto(
    Guid Id,
    string ActorName,
    string ActorRole,
    string Action,
    string EntityType,
    string EntityId,
    string Summary,
    string? MetadataJson,
    DateTime OccurredAtUtc);
