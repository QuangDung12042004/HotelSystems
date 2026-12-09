using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Rooms.Commands;

public record MarkRoomCleanedCommand(Guid RoomId) : IRequest;

public class MarkRoomCleanedCommandValidator : AbstractValidator<MarkRoomCleanedCommand>
{
    public MarkRoomCleanedCommandValidator()
    {
        RuleFor(x => x.RoomId)
            .NotEmpty().WithMessage("Mã phòng không được để trống.");
    }
}

public class MarkRoomCleanedCommandHandler : IRequestHandler<MarkRoomCleanedCommand>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IRealtimeNotifier? _realtimeNotifier;

    public MarkRoomCleanedCommandHandler(
        IUnitOfWork unitOfWork,
        IRealtimeNotifier? realtimeNotifier = null)
    {
        _unitOfWork = unitOfWork;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task Handle(MarkRoomCleanedCommand request, CancellationToken cancellationToken)
    {
        var room = await _unitOfWork.Rooms.GetByIdAsync(request.RoomId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy phòng với mã {request.RoomId}.");

        room.MarkAsClean();
        _unitOfWork.Rooms.Update(room);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (_realtimeNotifier is not null)
        {
            await _realtimeNotifier.NotifyRoomRackChangedAsync(
                room.RoomNumber,
                room.Status.ToString(),
                cancellationToken);
        }
    }
}
