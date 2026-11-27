using FoodOrder.API.Entities;
using Microsoft.EntityFrameworkCore;

namespace FoodOrder.API.Data;

public class PosDbContext : DbContext
{
    public PosDbContext(DbContextOptions<PosDbContext> options) : base(options)
    {
    }

    public DbSet<MenuItem> MenuItems => Set<MenuItem>();
    public DbSet<PosOrder> PosOrders => Set<PosOrder>();
    public DbSet<PosOrderItem> PosOrderItems => Set<PosOrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<MenuItem>(b =>
        {
            b.ToTable("MenuItems");
            b.HasKey(m => m.Id);
            b.Property(m => m.Code).IsRequired().HasMaxLength(20).IsUnicode(false);
            b.HasIndex(m => m.Code).IsUnique();
            b.Property(m => m.Name).IsRequired().HasMaxLength(150);
            b.Property(m => m.Category).IsRequired().HasMaxLength(50);
            b.Property(m => m.Description).HasMaxLength(300);
            b.Property(m => m.Price).HasPrecision(18, 2);
        });

        modelBuilder.Entity<PosOrder>(b =>
        {
            b.ToTable("PosOrders");
            b.HasKey(o => o.Id);
            b.Property(o => o.OrderCode).IsRequired().HasMaxLength(30).IsUnicode(false);
            b.HasIndex(o => o.OrderCode).IsUnique();
            b.HasIndex(o => o.CreatedAt);
            b.Property(o => o.RoomNumber).HasMaxLength(10).IsUnicode(false);
            b.Property(o => o.TableNumber).HasMaxLength(40);
            b.Property(o => o.GuestName).HasMaxLength(100);
            b.Property(o => o.Note).HasMaxLength(300);
            b.Property(o => o.CancelReason).HasMaxLength(200);
            b.Property(o => o.Status).IsRequired();
            b.Property(o => o.SubTotal).HasPrecision(18, 2);
            b.Property(o => o.DiscountAmount).HasPrecision(18, 2);
            b.Property(o => o.TotalAmount).HasPrecision(18, 2);
            b.Property(o => o.CreatedBy).IsRequired().HasMaxLength(50);

            b.HasMany(o => o.Items)
             .WithOne()
             .HasForeignKey(i => i.PosOrderId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PosOrderItem>(b =>
        {
            b.ToTable("PosOrderItems");
            b.HasKey(i => i.Id);
            b.Property(i => i.MenuItemName).IsRequired().HasMaxLength(150);
            b.Property(i => i.UnitPrice).HasPrecision(18, 2);
        });
    }
}
