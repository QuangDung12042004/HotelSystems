using Hotel.Domain.Entities;
using Hotel.Infrastructure.Persistence.Inbox;
using Microsoft.EntityFrameworkCore;

namespace Hotel.Infrastructure.Persistence
{
    public class HotelDbContext : DbContext
    {
        public HotelDbContext(DbContextOptions<HotelDbContext> options) : base(options)
        {
        }
        public DbSet<RoomType> RoomTypes => Set<RoomType>();
        public DbSet<Room> Rooms => Set<Room>();
        public DbSet<Booking> Bookings => Set<Booking>();
        public DbSet<FolioItem> FolioItems => Set<FolioItem>();
        public DbSet<Payment> Payments => Set<Payment>();
        public DbSet<Guest> Guests => Set<Guest>();
        public DbSet<AppUser> Users => Set<AppUser>();
        public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
        public DbSet<ProcessedMessage> ProcessedMessages => Set<ProcessedMessage>();
        public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
        public DbSet<PromoCode> PromoCodes => Set<PromoCode>();
        public DbSet<ProcessedWebhook> ProcessedWebhooks => Set<ProcessedWebhook>();
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // Tự động quét và nạp tất cả các class cấu hình Fluent API trong project này
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(HotelDbContext).Assembly);
        }

    }
}
