using Hotel.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Hotel.Application.DTOs
{
    public class RoomRackDto
    {
        public Guid RoomId { get; init; }
        public string RoomNumber { get; init; } = string.Empty;
        public int Floor { get; init; }
        public decimal BasePricePerNight { get; init; }
        public RoomStatus RoomStatus { get; init; }
        public string RoomStatusName => RoomStatus.ToString();

        public Guid RoomTypeId { get; init; }
        public string RoomTypeName { get; init; } = string.Empty;
        public string RoomTypeCode { get; init; } = string.Empty;
        public int MaxOccupancy { get; init; }
        public Guid? CurrentBookingId { get; init; }
        public string? CurrentBookingCode { get; init; }
        public string? CurrentGuestName { get; init; }
        public DateTime? CheckInDate { get; init; }
        public DateTime? CheckOutDate { get; init; }
        public decimal CurrentPosCharges { get; init; }
        public decimal CurrentTotalAmount { get; init; }
    }
}
