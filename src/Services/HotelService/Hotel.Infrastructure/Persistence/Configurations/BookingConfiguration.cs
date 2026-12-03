using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class BookingConfiguration : IEntityTypeConfiguration<Booking>
    {
        public void Configure(EntityTypeBuilder<Booking> builder)
        {
            builder.ToTable("Bookings");
            builder.HasKey(b => b.Id);
            builder.Property(b => b.BookingCode)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false);
            builder.Property(b => b.GuestName)
                .IsRequired()
                .HasMaxLength(100)
                .IsUnicode(true);
            builder.Property(b => b.GuestPhone)
                .IsRequired()
                .HasMaxLength(20)
                .IsUnicode(false);
            builder.Property(b => b.PricePerNight)
                .HasPrecision(18, 2);
            builder.Property(b => b.Status)
                .HasConversion<int>();
            builder.Property(b => b.RowVersion)
                .IsRowVersion();
            builder.HasIndex(b => b.BookingCode)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");
            builder.HasIndex(b => new { b.RoomId, b.CheckInDate, b.CheckOutDate });
            builder.HasOne(b => b.Room)
                .WithMany()
                .HasForeignKey(b => b.RoomId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasQueryFilter(b => !b.IsDeleted);
            builder.Property(b => b.PosCharges).HasPrecision(18, 2);
            builder.Property(b => b.TotalAmount).HasPrecision(18, 2);
            builder.Property(b => b.PaidAmount).HasPrecision(18, 2).HasDefaultValue(0m);
            builder.Property(b => b.VipDiscountPercent).HasPrecision(5, 2).HasDefaultValue(0m);
            builder.Ignore(b => b.BalanceDue);
            builder.Ignore(b => b.PendingDepositAmount);
            builder.Property(b => b.CheckedInAtUtc);
            builder.Property(b => b.CheckedOutAtUtc);
            builder.Property(b => b.CancelledAtUtc);
            builder.Property(b => b.HoldNote).HasMaxLength(250).IsUnicode(true);
            builder.Property(b => b.HoldExtensionMinutes).HasDefaultValue(0);
            builder.Property(b => b.Adults).HasDefaultValue(1);
            builder.Property(b => b.Children).HasDefaultValue(0);
            builder.Property(b => b.SpecialRequests).HasMaxLength(500).IsUnicode(true);
            builder.HasOne(b => b.Guest)
                .WithMany(g => g.Bookings)
                .HasForeignKey(b => b.GuestId)
                .OnDelete(DeleteBehavior.SetNull);
            builder.HasMany(b => b.FolioItems)
                .WithOne()
                .HasForeignKey(f => f.BookingId)
                .OnDelete(DeleteBehavior.Cascade);
            builder.HasMany(b => b.Payments)
                .WithOne()
                .HasForeignKey(p => p.BookingId)
                .OnDelete(DeleteBehavior.Cascade);
            builder.Metadata
                .FindNavigation(nameof(Booking.FolioItems))?
                .SetPropertyAccessMode(PropertyAccessMode.Field);
            builder.Metadata
                .FindNavigation(nameof(Booking.Payments))?
                .SetPropertyAccessMode(PropertyAccessMode.Field);
        }
    }
}
