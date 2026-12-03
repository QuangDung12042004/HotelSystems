using Hotel.Domain.Common;
using Hotel.Domain.Enums;
using Hotel.Domain.Exceptions;

namespace Hotel.Domain.Entities
{
    public class Room : BaseEntity
    {
        public Guid RoomTypeId { get; private set; }
        public string RoomNumber { get; private set; } = string.Empty;
        public int Floor { get; private set; }
        public decimal BasePricePerNight { get; private set; }
        public RoomStatus Status { get; private set; }
        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();
        public RoomType? RoomType { get; private set; }

        private Room() { }

        public Room(Guid roomTypeId, string roomNumber, int floor, decimal basePricePerNight)
        {
            if (roomTypeId == Guid.Empty) throw new DomainException("Mã hạng phòng không hợp lệ.");
            if (string.IsNullOrWhiteSpace(roomNumber)) throw new DomainException("Số phòng không được để trống.");
            if (floor <= 0) throw new DomainException("Số tầng phải lớn hơn 0.");
            if (basePricePerNight < 0) throw new DomainException("Giá cơ bản mỗi đêm không được nhỏ hơn 0.");

            RoomTypeId = roomTypeId;
            RoomNumber = roomNumber.Trim();
            Floor = floor;
            BasePricePerNight = basePricePerNight;
            Status = RoomStatus.Available;
        }

        public void CheckIn()
        {
            if (Status != RoomStatus.Available) throw new DomainException("Phòng không có sẵn để nhận khách.");
            Status = RoomStatus.Occupied;
            MarkAsUpdated();
        }

        public void CheckOut()
        {
            if (Status != RoomStatus.Occupied) throw new DomainException("Phòng không đang được sử dụng để trả phòng.");
            Status = RoomStatus.Dirty;
            MarkAsUpdated();
        }

        public void MarkAsClean()
        {
            if (Status != RoomStatus.Dirty) throw new DomainException("Phòng không ở trạng thái cần dọn dẹp để đánh dấu sạch.");
            Status = RoomStatus.Available;
            MarkAsUpdated();
        }

        public void PutUnderMaintenance()
        {
            if (Status == RoomStatus.Occupied) throw new DomainException("Phòng đang được sử dụng không thể đưa vào bảo trì.");
            Status = RoomStatus.Maintenance;
            MarkAsUpdated();
        }

        public void FinishMaintenance()
        {
            if (Status != RoomStatus.Maintenance)
                throw new DomainException("Phòng không ở trạng thái bảo trì.");
            // Sau khi bảo trì xong, chuyển sang Dirty để buồng phòng vệ sinh trước khi mở bán
            Status = RoomStatus.Dirty;
            MarkAsUpdated();
        }

        public void UpdateDetails(Guid roomTypeId, int floor, decimal basePricePerNight)
        {
            if (roomTypeId == Guid.Empty) throw new DomainException("Mã hạng phòng không hợp lệ.");
            if (floor <= 0) throw new DomainException("Số tầng phải lớn hơn 0.");
            if (basePricePerNight < 0) throw new DomainException("Giá cơ bản mỗi đêm không được nhỏ hơn 0.");

            RoomTypeId = roomTypeId;
            Floor = floor;
            BasePricePerNight = basePricePerNight;
            MarkAsUpdated();
        }
    }
}
