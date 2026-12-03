using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class RoomConfiguration : IEntityTypeConfiguration<Room>
    {
        public void Configure(EntityTypeBuilder<Room> builder)
        {
            builder.ToTable("Rooms");
            builder.HasKey(r => r.Id);
            builder.Property(r => r.RoomNumber)
                .IsRequired()
                .HasMaxLength(10)
                .IsUnicode(false);
            builder.Property(r => r.Floor)
                .HasColumnName("floor");
            builder.Property(r => r.BasePricePerNight)
                .HasPrecision(18, 2)
                .IsRequired();
            builder.Property(r => r.Status)
                .HasConversion<int>();
            builder.Property(r => r.RowVersion)
                .IsRowVersion();
            builder.HasIndex(r => r.RoomNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");
            builder.HasOne(r => r.RoomType)
                .WithMany(rt => rt.Rooms)
                .HasForeignKey(r => r.RoomTypeId)
                .OnDelete(DeleteBehavior.Restrict);
            builder.HasQueryFilter(r => !r.IsDeleted);
        }
    }
}
