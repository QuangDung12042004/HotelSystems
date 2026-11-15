using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Domain.Enums
{
    public enum BookingStatus
    {
        Pending = 1,  //còn phòng
        Confirmed = 2, //xác nhận đặt phòng
        CheckedIn = 3, //đã và đang ở lại
        CheckedOut = 4, //đã check-out
        Cancelled = 5 //đã hủy
    }
}
