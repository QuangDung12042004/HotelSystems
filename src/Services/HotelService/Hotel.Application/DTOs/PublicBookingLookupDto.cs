using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs
{
    public class PublicBookingLookupDto
    {
        public Guid Id { get; set; }
        public string BookingCode { get; set; } = string.Empty;
        public string RoomNumber { get; set; } = string.Empty;
        public string RoomTypeName { get; set; } = string.Empty;
        public string GuestName { get; set; } = string.Empty;
        public string MaskedPhone { get; set; } = string.Empty;
        public DateTime CheckInDate { get; set; }
        public DateTime CheckOutDate { get; set; }
        public decimal PricePerNight { get; set; }
        public decimal PosCharges { get; set; }
        public decimal TotalAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public decimal PendingDepositAmount { get; set; }
        public decimal BalanceDue => TotalAmount - PaidAmount;
        public BookingStatus Status { get; set; }
        public string StatusName => Status.ToString();
        public DateTime CreatedAt { get; set; }
        public DateTime CheckInDeadlineUtc { get; set; }
        public int HoldExtensionMinutes { get; set; }
        public string? HoldNote { get; set; }
    }
}
