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
    public class BookingCongiguration : IEntityTypeConfiguration<Booking>
    {
        public void Configure(EntityTypeBuilder<Booking> builder)
        {
            builder.ToTable("Bookings");
            builder.HasKey(b => b.Id);
            builder.Property(b => b.BookingCode)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false); // Không sử dụng Unicode cho cột BookingCode
            builder.Property(b => b.GuestName)
                .IsRequired()
                .HasMaxLength(100)
                .IsUnicode(false); // Không sử dụng Unicode cho cột GuestName
            builder.Property(b => b.GuestPhone)
                .IsRequired()
                .HasMaxLength(20)
                .IsUnicode(false); // Không sử dụng Unicode cho cột GuestPhone
            builder.Property(b => b.PricePerNight)
                .HasPrecision(18, 2); // Định dạng số thập phân với 2 chữ số thập phân
            
            builder.Property(b => b.Status)
                .HasConversion<int>(); // Chuyển đổi enum sang int khi lưu vào cơ sở dữ liệu
            builder.HasIndex(b => b.BookingCode)
                .IsUnique()
                .HasFilter("Isdeleted = 0"); // Chỉ áp dụng chỉ mục cho các bản ghi chưa bị xóa
            builder.HasIndex(b => new { b.RoomId, b.CheckInDate, b.CheckOutDate });

            builder.HasOne(b => b.Room)
                .WithMany()
                .HasForeignKey(b => b.RoomId)
                .OnDelete(DeleteBehavior.Restrict); // Không xóa các booking khi phòng bị xóa
            builder.HasQueryFilter(b => !b.IsDeleted); // Lọc các bản ghi đã bị xóa khi truy vấn
        }
    }
}
