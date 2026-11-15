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
    public class RoomConfiguration : IEntityTypeConfiguration<Room>
    {
        public void Configure(EntityTypeBuilder<Room> builder)
        {
            builder.ToTable("Rooms");
            builder.HasKey(r => r.Id);
            builder.Property(r => r.RoomNumber)
                .IsRequired()
                .HasMaxLength(10)
                .IsUnicode(false); // Không sử dụng Unicode cho cột RoomNumber
            builder.Property(r => r.BasePricePerNight)
                .IsRequired();
            builder.Property(r => r.Status)
                .HasConversion<int>(); // Chuyển đổi enum sang string khi lưu vào cơ sở dữ liệu
            builder.HasIndex(r => r.RoomNumber)
                .IsUnique() // Đảm bảo rằng RoomNumber là duy nhất
                .HasFilter("Isdeleted = 0"); // Chỉ áp dụng chỉ mục cho các bản ghi chưa bị xóa 
            builder.HasOne(r => r.RoomType)
                .WithMany(rt => rt.Rooms)
                .HasForeignKey(r => r.RoomTypeId)
                .OnDelete(DeleteBehavior.Restrict); // Không xóa các phòng khi loại phòng bị xóa
            builder.HasQueryFilter(r => !r.IsDeleted); // Lọc các bản ghi đã bị xóa khi truy vấn
        }
    }
}
