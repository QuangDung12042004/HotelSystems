using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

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
        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();
        public decimal PosCharges { get; private set; }
        public DateTime CheckInDeadlineUtc { get; private set; }
        public int HoldExtensionMinutes { get; private set; }
        public string? HoldNote { get; private set; }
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

            // Giờ nhận phòng chuẩn: 14:00 giờ VN (07:00 UTC) hoặc thời điểm tạo đơn nếu đặt muộn hơn, cộng 3 tiếng giữ phòng
            DateTime standardCheckInUtc = DateTime.SpecifyKind(checkInDate.Date.AddHours(7), DateTimeKind.Utc);
            DateTime baseStartUtc = standardCheckInUtc > CreatedAt ? standardCheckInUtc : CreatedAt;
            CheckInDeadlineUtc = baseStartUtc.AddHours(3);
            HoldExtensionMinutes = 0;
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
            PosCharges += additionalPosCharges;
            TotalAmount += additionalPosCharges;
            Status = BookingStatus.CheckedOut;
            MarkAsUpdated();
        }
        public void CancelBooking()
        {
            if (Status != BookingStatus.Confirmed && Status != BookingStatus.Pending)
                throw new DomainException("Chỉ có thể hủy các đơn đặt phòng chưa nhận phòng.");
            Status = BookingStatus.Cancelled;
            MarkAsUpdated();
        }
        public void AddPosCharge(decimal amount)
        {
            if (Status != BookingStatus.CheckedIn)
                throw new DomainException("Chỉ có thể cộng phí POS cho đơn đặt phòng đang ở trạng thái Checked-In.");
            if (amount <= 0)
                throw new DomainException("Số tiền phụ thu POS phải lớn hơn 0.");
            PosCharges += amount;
            TotalAmount += amount;
            MarkAsUpdated();
        }

        public void ExtendHold(int additionalMinutes, string? note = null)
        {
            if (Status != BookingStatus.Confirmed)
                throw new DomainException("Chỉ có thể gia hạn giữ phòng cho đơn đang chờ nhận phòng (Confirmed).");
            if (additionalMinutes <= 0 || additionalMinutes > 60)
                throw new DomainException("Thời gian gia hạn mỗi lần phải từ 1 đến 60 phút.");
            if (HoldExtensionMinutes + additionalMinutes > 60)
                throw new DomainException($"Chỉ được giữ phòng trễ tối đa 60 phút (đã gia hạn {HoldExtensionMinutes} phút).");

            HoldExtensionMinutes += additionalMinutes;
            CheckInDeadlineUtc = CheckInDeadlineUtc.AddMinutes(additionalMinutes);
            if (!string.IsNullOrWhiteSpace(note))
                HoldNote = note.Trim();
            MarkAsUpdated();
        }

        public void CancelAsNoShow()
        {
            if (Status != BookingStatus.Confirmed) return;
            Status = BookingStatus.Cancelled;
            HoldNote = "Tự động hủy do quá hạn nhận phòng 3 tiếng (No-show)";
            MarkAsUpdated();
        }
    }
}
