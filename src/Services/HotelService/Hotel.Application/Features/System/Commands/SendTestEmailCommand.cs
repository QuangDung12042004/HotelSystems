using FluentValidation;
using Hotel.Application.Common.Interfaces;
using MediatR;

namespace Hotel.Application.Features.System.Commands;

public record SendTestEmailResultDto(bool IsSmtpConfigured, string Message);

public record SendTestEmailCommand(string ToEmail, string TriggeredBy) : IRequest<SendTestEmailResultDto>;

public class SendTestEmailCommandValidator : AbstractValidator<SendTestEmailCommand>
{
    public SendTestEmailCommandValidator()
    {
        RuleFor(x => x.ToEmail)
            .NotEmpty().WithMessage("Vui lòng nhập địa chỉ email hợp lệ.")
            .EmailAddress().WithMessage("Vui lòng nhập địa chỉ email hợp lệ.");
    }
}

internal sealed class SendTestEmailCommandHandler : IRequestHandler<SendTestEmailCommand, SendTestEmailResultDto>
{
    private readonly IBookingNotificationService _notificationService;
    private readonly IEmailStatusReader _emailStatusReader;

    public SendTestEmailCommandHandler(
        IBookingNotificationService notificationService,
        IEmailStatusReader emailStatusReader)
    {
        _notificationService = notificationService;
        _emailStatusReader = emailStatusReader;
    }

    public async Task<SendTestEmailResultDto> Handle(
        SendTestEmailCommand request,
        CancellationToken cancellationToken)
    {
        string email = request.ToEmail.Trim();
        string triggeredBy = string.IsNullOrWhiteSpace(request.TriggeredBy) ? "staff" : request.TriggeredBy.Trim();

        await _notificationService.QueueTestEmailAsync(email, triggeredBy, cancellationToken);

        var status = _emailStatusReader.GetStatus();
        string message = status.IsSmtpConfigured
            ? $"Đã đưa email kiểm thử tới {email} vào hàng đợi gửi SMTP."
            : $"Đã ghi nhận email kiểm thử tới {email} (chế độ Preview — chưa cấu hình EmailSettings:SmtpHost).";

        return new SendTestEmailResultDto(status.IsSmtpConfigured, message);
    }
}
