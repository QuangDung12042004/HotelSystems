using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Entities
{
    public class Booking : BaseEntity
    {
        public Guid RoomId { get; private set; }
        public string BookingCode { get; private set; } = string.Empty;
        public string GuestName { get; private set; } = string.Empty;
        public string GuestPhone { get; private set; } = string.Empty;
        public DateTime CheckInDate { get; private set; }
        public DateTime CheckOutDate { get; private set; }
        public decimal PricePerNight { get; private set; }
        public decimal TotalAmount { get; private set; }
        public BookingStatus Status { get; private set; }
        public Room? Room { get; private set; }
        private Booking() { }
        public Booking(Guid roomId, string guestName, string guestPhone, DateTime checkInDate, DateTime checkOutDate, decimal pricePerNight)
        {
            if (string.IsNullOrWhiteSpace(guestName)) throw new DomainException("Tên khách hàng không được để trống.");
            if (string.IsNullOrWhiteSpace(guestPhone)) throw new DomainException("Số điện thoại khách hàng không được để trống.");
            if (roomId == Guid.Empty) throw new DomainException("Mã phòng không hợp lệ.");
            int nights = (checkOutDate - checkInDate).Days;
            if (nights <= 0) throw new DomainException("Ngày trả phòng phải lớn hơn ngày nhận phòng.");
            if (pricePerNight < 0) throw new DomainException("Giá mỗi đêm không được nhỏ hơn 0.");
            BookingCode = $"BK-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..4].ToUpperInvariant()}";
            RoomId = roomId;
            GuestName = guestName.Trim();
            GuestPhone = guestPhone.Trim();
            CheckInDate = checkInDate;
            CheckOutDate = checkOutDate;
            PricePerNight = pricePerNight;
            TotalAmount = nights * pricePerNight;
            Status = BookingStatus.Confirmed;
        }
        public void CheckInGuest()
        {
            if (Status != BookingStatus.Confirmed) throw new DomainException("Chỉ có thể nhận khách cho các đặt phòng đã xác nhận.");
            Status = BookingStatus.CheckedIn;
            MarkAsUpdated();
        }
        public void CheckOutGuest(decimal additionalPosCharges = 0)
        {
            if (Status != BookingStatus.CheckedIn) throw new DomainException("Chỉ có thể làm thủ tục Check-out cho đơn đặt phòng đang ở trạng thái Checked-In.");
            if (additionalPosCharges < 0) throw new DomainException("Các khoản phí bổ sung không được nhỏ hơn 0.");
            TotalAmount += additionalPosCharges;
            Status = BookingStatus.CheckedOut;
            MarkAsUpdated();
        }
        public void CancelBooking()
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.CheckedIn) throw new DomainException("Chỉ có thể hủy các đặt phòng đã xác nhận.");
            Status = BookingStatus.Cancelled;
            MarkAsUpdated();
        }
    }
}
