using FluentValidation;
using Hotel.Application.Common.Behaviors;
using Microsoft.Extensions.DependencyInjection;

namespace Hotel.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        var assemply = typeof(DependencyInjection).Assembly;
        services.AddValidatorsFromAssembly(assemply);
        // Tự động tìm và đăng ký toàn bộ CommandHandlers và QueryHandlers trong project Hotel.Application
        services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssembly(assemply);
            cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
        });
        return services;
    }
}