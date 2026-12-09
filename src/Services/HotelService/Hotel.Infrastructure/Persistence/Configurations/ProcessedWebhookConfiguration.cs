using Hotel.Infrastructure.Persistence.Inbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations;

public class ProcessedWebhookConfiguration : IEntityTypeConfiguration<ProcessedWebhook>
{
    public void Configure(EntityTypeBuilder<ProcessedWebhook> builder)
    {
        builder.ToTable("ProcessedWebhooks");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Provider)
            .IsRequired()
            .HasMaxLength(40)
            .IsUnicode(false);

        builder.Property(x => x.ExternalTransactionId)
            .IsRequired()
            .HasMaxLength(120)
            .IsUnicode(false);

        builder.Property(x => x.BookingCode)
            .HasMaxLength(40)
            .IsUnicode(false);

        builder.Property(x => x.Amount)
            .HasPrecision(18, 2);

        builder.Property(x => x.RawContent)
            .HasMaxLength(500);

        builder.HasIndex(x => new { x.Provider, x.ExternalTransactionId })
            .IsUnique();
    }
}
