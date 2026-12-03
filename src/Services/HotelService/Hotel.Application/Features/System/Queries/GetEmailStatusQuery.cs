using Hotel.Application.Common.Interfaces;
using MediatR;

namespace Hotel.Application.Features.System.Queries;

public record GetEmailStatusQuery : IRequest<EmailStatusSnapshot>;

internal sealed class GetEmailStatusQueryHandler : IRequestHandler<GetEmailStatusQuery, EmailStatusSnapshot>
{
    private readonly IEmailStatusReader _emailStatusReader;

    public GetEmailStatusQueryHandler(IEmailStatusReader emailStatusReader)
    {
        _emailStatusReader = emailStatusReader;
    }

    public Task<EmailStatusSnapshot> Handle(GetEmailStatusQuery request, CancellationToken cancellationToken)
    {
        return Task.FromResult(_emailStatusReader.GetStatus());
    }
}
