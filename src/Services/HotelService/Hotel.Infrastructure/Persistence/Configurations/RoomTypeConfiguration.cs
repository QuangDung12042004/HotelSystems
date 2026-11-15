using Hotel.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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
                .IsUnicode(false); // Không sử dụng Unicode cho cột Code
            builder.Property(rt => rt.Name)
                .IsRequired()
                .HasMaxLength(100);
            builder.Property(rt => rt.DefaultPricePerNight)
                .IsRequired()
                .HasColumnType("decimal(18,2)"); // Định dạng số thập phân với 2 chữ số thập phân
            builder.HasIndex(rt => rt.Code)
                .IsUnique() // Đảm bảo rằng Code là duy nhất
                .HasFilter("Isdeleted = 0"); // Chỉ áp dụng chỉ mục cho các bản ghi chưa bị xóa 
            builder.Metadata
                .FindNavigation(nameof(RoomType.Rooms))?
                .SetPropertyAccessMode(PropertyAccessMode.Field); // Sử dụng chế độ truy cập trường cho navigation property Rooms
            builder.HasQueryFilter(rt => !rt.IsDeleted); // Lọc các bản ghi đã bị xóa khi truy vấn
        }
    }
}
