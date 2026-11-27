using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Users.Queries;

public record StaffUserDto(
    Guid Id,
    string UserName,
    string FullName,
    string Role,
    bool IsActive,
    DateTime CreatedAt);

public record GetUsersQuery : IRequest<IReadOnlyList<StaffUserDto>>;

public class GetUsersQueryHandler : IRequestHandler<GetUsersQuery, IReadOnlyList<StaffUserDto>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetUsersQueryHandler(IUnitOfWork unitOfWork) => _unitOfWork = unitOfWork;

    public async Task<IReadOnlyList<StaffUserDto>> Handle(GetUsersQuery request, CancellationToken ct)
    {
        var users = await _unitOfWork.Users.GetAllAsync(ct);
        return users
            .OrderBy(u => u.Role)
            .ThenBy(u => u.UserName)
            .Select(u => new StaffUserDto(u.Id, u.UserName, u.FullName, u.Role, u.IsActive, u.CreatedAt))
            .ToList()
            .AsReadOnly();
    }
}