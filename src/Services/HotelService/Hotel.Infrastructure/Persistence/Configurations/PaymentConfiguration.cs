using Hotel.Domain.Entities;
using Hotel.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
    {
        public void Configure(EntityTypeBuilder<Payment> builder)
        {
            builder.ToTable("Payments");
            builder.HasKey(p => p.Id);
            builder.Property(p => p.Id).ValueGeneratedNever();

            builder.Property(p => p.Amount)
                .HasPrecision(18, 2);

            builder.Property(p => p.Method)
                .HasConversion<int>()
                .IsRequired();

            builder.Property(p => p.Type)
                .HasConversion<int>()
                .IsRequired();

            builder.Property(p => p.Status)
                .HasConversion<int>()
                .HasDefaultValue(PaymentStatus.Verified)
                .IsRequired();

            builder.Property(p => p.TransactionRef)
                .HasMaxLength(100)
                .IsUnicode(false);

            builder.Property(p => p.Note)
                .HasMaxLength(500)
                .IsUnicode(true);

            builder.Property(p => p.RecordedBy)
                .IsRequired()
                .HasMaxLength(50)
                .IsUnicode(false);

            builder.Property(p => p.PaidAtUtc)
                .IsRequired();

            builder.Property(p => p.VerifiedBy)
                .HasMaxLength(50)
                .IsUnicode(false);

            builder.Property(p => p.VerifiedAtUtc);

            builder.HasIndex(p => p.BookingId);
            builder.HasQueryFilter(p => !p.IsDeleted);
        }
    }
}
