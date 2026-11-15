using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Enums
{
    public enum RoomStatus
    {
        Available = 1,  // còn phòng
        Occupied = 2,  // đang có khách
        Dirty = 3,  // chưa dọn dẹp
        Maintenance = 4  // đang bảo trì
    }
}
