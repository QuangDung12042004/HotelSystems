using Hotel.Infrastructure.Persistence.Inbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations;

public class ProcessedMessageConfiguration : IEntityTypeConfiguration<ProcessedMessage>
{
    public void Configure(EntityTypeBuilder<ProcessedMessage> builder)
    {
        builder.ToTable("ProcessedMessages");
        builder.HasKey(m => m.EventId);
        builder.HasIndex(m => m.OrderId).IsUnique(); // Chặn 1 đơn POS bị cộng tiền 2 lần
        builder.Property(m => m.OrderCode).IsRequired().HasMaxLength(30).IsUnicode(false);
        builder.Property(m => m.Amount).HasPrecision(18, 2);
    }
}