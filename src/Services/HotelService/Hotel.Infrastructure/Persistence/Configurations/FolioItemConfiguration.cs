using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class FolioItemConfiguration : IEntityTypeConfiguration<FolioItem>
    {
        public void Configure(EntityTypeBuilder<FolioItem> builder)
        {
            builder.ToTable("FolioItems");
            builder.HasKey(f => f.Id);
            builder.Property(f => f.Id).ValueGeneratedNever();

            builder.Property(f => f.Type)
                .HasConversion<int>()
                .IsRequired();

            builder.Property(f => f.Description)
                .IsRequired()
                .HasMaxLength(250)
                .IsUnicode(true);

            builder.Property(f => f.Amount)
                .HasPrecision(18, 2);

            builder.Property(f => f.ReferenceCode)
                .HasMaxLength(50)
                .IsUnicode(false);

            builder.Property(f => f.CreatedBy)
                .IsRequired()
                .HasMaxLength(50)
                .IsUnicode(false);

            builder.HasIndex(f => f.BookingId);
            builder.HasQueryFilter(f => !f.IsDeleted);
        }
    }
}
