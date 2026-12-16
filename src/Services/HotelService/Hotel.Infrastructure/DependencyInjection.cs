using Hotel.Application.Common.Interfaces;
using Hotel.Domain.Interfaces;
using Hotel.Infrastructure.Authentication;
using Hotel.Infrastructure.BackgroundJobs;
using Hotel.Infrastructure.Messaging;
using Hotel.Infrastructure.Notifications;
using Hotel.Infrastructure.Persistence;
using Hotel.Infrastructure.Persistence.DapperQueries;
using Hotel.Infrastructure.Persistence.Repositories;
using Hotel.Infrastructure.Services;
using Hotel.Infrastructure.Time;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Hotel.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        string? connectionString = configuration.GetConnectionString("HotelDbConnection");

        // Chỉ đặt CommandTimeout(30); KHÔNG bật EnableRetryOnFailure vì UnitOfWork sử dụng BeginTransactionAsync thủ công
        services.AddDbContext<HotelDbContext>(options =>
            options.UseSqlServer(connectionString, sqlOptions => sqlOptions.CommandTimeout(30)));

        services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
        services.AddScoped<IRoomTypeRepository, RoomTypeRepository>();
        services.AddScoped<IRoomRepository, RoomRepository>();
        services.AddScoped<IBookingRepository, BookingRepository>();
        services.AddScoped<IGuestRepository, GuestRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IAuditLogRepository, AuditLogRepository>();
        services.AddScoped<IPromoCodeRepository, PromoCodeRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IPricingService, RoomPricingService>();
        services.AddScoped<IWebhookIdempotencyStore, WebhookIdempotencyStore>();
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();

        services.AddScoped<IRoomReadRepository, RoomReadRepository>();
        services.AddScoped<IBookingReadRepository, BookingReadRepository>();
        services.AddSingleton<IClock, SystemClock>();
        services.AddScoped<IReportReadRepository, ReportReadRepository>();
        services.AddScoped<IPosChargeSyncService, PosChargeSyncService>();

        // Hàng đợi gửi Email bất đồng bộ (Singleton chung cho cả IEmailService và HostedService)
        services.AddSingleton<BackgroundEmailService>();
        services.AddSingleton<IEmailService>(sp => sp.GetRequiredService<BackgroundEmailService>());
        services.AddSingleton<IEmailStatusReader>(sp => sp.GetRequiredService<BackgroundEmailService>());
        services.AddSingleton<IBookingNotificationService, BookingNotificationService>();
        services.AddHostedService(sp => sp.GetRequiredService<BackgroundEmailService>());

        services.AddHostedService<PosRoomChargeConsumer>();
        services.AddHostedService<NoShowCancellationWorker>();
        services.AddHostedService<RefreshTokenCleanupWorker>();

        return services;
    }
}
