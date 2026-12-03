using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class GuestConfiguration : IEntityTypeConfiguration<Guest>
    {
        public void Configure(EntityTypeBuilder<Guest> builder)
        {
            builder.ToTable("Guests");
            builder.HasKey(g => g.Id);

            builder.Property(g => g.FullName)
                .IsRequired()
                .HasMaxLength(100)
                .IsUnicode(true);

            builder.Property(g => g.Phone)
                .IsRequired()
                .HasMaxLength(20)
                .IsUnicode(false);

            builder.HasIndex(g => g.Phone)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Property(g => g.Email)
                .HasMaxLength(100)
                .IsUnicode(false);

            builder.Property(g => g.IdentityType)
                .HasConversion<int?>();

            builder.Property(g => g.IdentityNumber)
                .HasMaxLength(50)
                .IsUnicode(false);

            builder.HasIndex(g => g.IdentityNumber)
                .IsUnique()
                .HasFilter("[IdentityNumber] IS NOT NULL AND [IsDeleted] = 0");

            builder.Property(g => g.Nationality)
                .IsRequired()
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasDefaultValue("VN");

            builder.Property(g => g.DateOfBirth);

            builder.Property(g => g.IsVip)
                .HasDefaultValue(false);

            builder.Property(g => g.Notes)
                .HasMaxLength(1000)
                .IsUnicode(true);

            builder.Property(g => g.PasswordHash)
                .HasMaxLength(200)
                .IsUnicode(false);

            builder.Ignore(g => g.HasAccount);
            builder.HasQueryFilter(g => !g.IsDeleted);
        }
    }
}
