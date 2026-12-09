using Hotel.Application.DTOs;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Audit.Queries;

public record GetAuditLogsQuery(
    string? Action = null,
    string? Keyword = null,
    DateTime? FromUtc = null,
    DateTime? ToUtc = null,
    int Limit = 100) : IRequest<IReadOnlyList<AuditLogDto>>;

internal sealed class GetAuditLogsQueryHandler : IRequestHandler<GetAuditLogsQuery, IReadOnlyList<AuditLogDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetAuditLogsQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<AuditLogDto>> Handle(GetAuditLogsQuery request, CancellationToken cancellationToken)
    {
        int clampedLimit = Math.Clamp(request.Limit, 1, 200);
        var logs = await _unitOfWork.AuditLogs.SearchAsync(
            request.Action,
            request.Keyword,
            request.FromUtc,
            request.ToUtc,
            clampedLimit,
            cancellationToken);

        return logs.Select(l => new AuditLogDto(
            l.Id,
            l.ActorName,
            l.ActorRole,
            l.Action,
            l.EntityType,
            l.EntityId,
            l.Summary,
            l.MetadataJson,
            l.OccurredAtUtc)).ToList();
    }
}
