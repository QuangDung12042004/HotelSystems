using FluentValidation;
using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using MediatR;

namespace Hotel.Application.Features.Bookings.Commands;

public record AddFolioItemCommand(
    Guid BookingId,
    FolioItemType Type,
    string Description,
    decimal Amount,
    string? ReferenceCode = null,
    string? CreatedBy = null,
    string? CreatedByRole = null) : IRequest<Guid>;

public class AddFolioItemCommandValidator : AbstractValidator<AddFolioItemCommand>
{
    public AddFolioItemCommandValidator()
    {
        RuleFor(x => x.BookingId)
            .NotEmpty().WithMessage("Mã đơn đặt phòng không được để trống.");

        RuleFor(x => x.Type)
            .IsInEnum().WithMessage("Loại khoản mục Folio không hợp lệ.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Mô tả khoản mục không được để trống.")
            .MaximumLength(250).WithMessage("Mô tả khoản mục tối đa 250 ký tự.");

        RuleFor(x => x.ReferenceCode)
            .MaximumLength(50).WithMessage("Mã tham chiếu tối đa 50 ký tự.")
            .When(x => !string.IsNullOrWhiteSpace(x.ReferenceCode));
    }
}

internal class AddFolioItemCommandHandler : IRequestHandler<AddFolioItemCommand, Guid>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IClock? _clock;

    public AddFolioItemCommandHandler(IUnitOfWork unitOfWork, IClock? clock = null)
    {
        _unitOfWork = unitOfWork;
        _clock = clock;
    }

    public async Task<Guid> Handle(AddFolioItemCommand request, CancellationToken cancellationToken)
    {
        if ((request.Type == FolioItemType.Discount || request.Amount < 0) && request.CreatedByRole != "Admin" && request.CreatedByRole != "Manager")
        {
            throw new UnauthorizedAccessException("Chỉ Quản lý hoặc Admin mới được giảm giá hoặc điều chỉnh âm hóa đơn.");
        }

        var booking = await _unitOfWork.Bookings.GetWithFolioAsync(request.BookingId, cancellationToken)
            ?? throw new DomainException($"Không tìm thấy đơn đặt phòng với mã {request.BookingId}.");

        var item = new FolioItem(
            booking.Id,
            request.Type,
            request.Description,
            request.Amount,
            request.ReferenceCode,
            request.CreatedBy);

        booking.AddFolioItem(item);

        if (request.Type == FolioItemType.Discount || request.Amount < 0m)
        {
            await _unitOfWork.AuditLogs.AddAsync(new AuditLog(
                request.CreatedBy,
                request.CreatedByRole,
                "FolioDiscountApplied",
                "Booking",
                booking.BookingCode,
                $"Áp dụng {request.Type} ({request.Amount:N0}đ) cho đơn {booking.BookingCode}: {request.Description}",
                occurredAtUtc: _clock?.UtcNow), cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return item.Id;
    }
}
