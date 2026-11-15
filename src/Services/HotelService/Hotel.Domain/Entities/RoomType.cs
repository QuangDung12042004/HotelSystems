using Hotel.Domain.Common;
using Hotel.Domain.Exceptions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Entities
{
    public class RoomType : BaseEntity
    {
        public string Code { get; private set; } = string.Empty;
        public string Name { get; private set; } = string.Empty;
        public int MaxOccupancy { get; private set; }
        public decimal DefaultPricePerNight { get; private set; }

        private readonly List<Room> _rooms = new();
        public IReadOnlyCollection<Room> Rooms => _rooms.AsReadOnly();
        private RoomType() { }
        public RoomType(string code, string name, int maxOccupancy, decimal defaultPricePerNight)
        {
            if (string.IsNullOrWhiteSpace(code)) throw new DomainException("Mã hạng phòng không được để trống.");
            if (string.IsNullOrWhiteSpace(name)) throw new DomainException("Tên hạng phòng không được để trống.");
            if (maxOccupancy < 0) throw new DomainException("Số lượng khách tối đa không được nhỏ hơn 0.");
            if (defaultPricePerNight < 0) throw new DomainException("Giá mặc định mỗi đêm không được nhỏ hơn 0.");
            Code = code.ToUpper();
            Name = name;
            MaxOccupancy = maxOccupancy;
            DefaultPricePerNight = defaultPricePerNight;
        }
        public void UpdateDefaultPrice(decimal newPrice)
        {
            if (newPrice < 0) throw new DomainException("Giá mặc định mỗi đêm không được nhỏ hơn 0.");
            if (DefaultPricePerNight == newPrice) return;
            DefaultPricePerNight = newPrice;
            MarkAsUpdated();
        }
        public void UpdateInfo(string newName, int newMaxOccupancy)
        {
            if (string.IsNullOrWhiteSpace(newName)) throw new DomainException("Tên hạng phòng không được để trống.");
            if (newMaxOccupancy < 0) throw new DomainException("Số lượng khách tối đa không được nhỏ hơn 0.");
            if (Name == newName && MaxOccupancy == newMaxOccupancy) return;
            Name = newName;
            MaxOccupancy = newMaxOccupancy;
            MarkAsUpdated();
        }
    }   
}
