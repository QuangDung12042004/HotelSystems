using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class RoomTypeConfiguration : IEntityTypeConfiguration<RoomType>
    {
        public void Configure(EntityTypeBuilder<RoomType> builder)
        {
            builder.ToTable("RoomTypes");
            builder.HasKey(rt => rt.Id);
            builder.Property(rt => rt.Code)
                .IsRequired()
                .HasMaxLength(50)
                .IsUnicode(false);
            builder.Property(rt => rt.Name)
                .IsRequired()
                .HasMaxLength(100);
            builder.Property(rt => rt.DefaultPricePerNight)
                .IsRequired()
                .HasColumnType("decimal(18,2)");
            builder.HasIndex(rt => rt.Code)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");
            builder.Metadata
                .FindNavigation(nameof(RoomType.Rooms))?
                .SetPropertyAccessMode(PropertyAccessMode.Field);
            builder.HasQueryFilter(rt => !rt.IsDeleted);
        }
    }
}
