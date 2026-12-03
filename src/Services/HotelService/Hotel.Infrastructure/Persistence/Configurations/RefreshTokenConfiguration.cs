using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hotel.Infrastructure.Persistence.Configurations
{
    public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
    {
        public void Configure(EntityTypeBuilder<RefreshToken> builder)
        {
            builder.ToTable("RefreshTokens");
            builder.HasKey(r => r.Id);

            builder.Property(r => r.TokenHash)
                .IsRequired()
                .HasMaxLength(128)
                .IsUnicode(false);

            builder.HasIndex(r => r.TokenHash)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.HasIndex(r => r.UserId);

            builder.Property(r => r.ReplacedByTokenHash)
                .HasMaxLength(128)
                .IsUnicode(false);

            builder.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Ignore(r => r.IsActive);
            builder.HasQueryFilter(r => !r.IsDeleted);
        }
    }
}
