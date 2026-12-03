using Hotel.Domain.Enums;

namespace Hotel.Application.DTOs
{
    public class BookingSummaryDto
    {
        public Guid Id { get; set; }
        public string BookingCode { get; set; } = string.Empty;
        public Guid RoomId { get; set; }
        public string RoomNumber { get; set; } = string.Empty;
        public int Floor { get; set; }
        public string RoomTypeName { get; set; } = string.Empty;
        public Guid? GuestId { get; set; }
        public string GuestName { get; set; } = string.Empty;
        public string GuestPhone { get; set; } = string.Empty;
        public string? GuestEmail { get; set; }
        public IdentityType? GuestIdentityType { get; set; }
        public string? GuestIdentityNumber { get; set; }
        public string? GuestNationality { get; set; }
        public bool GuestIsVip { get; set; }
        public int Adults { get; set; } = 1;
        public int Children { get; set; }
        public string? SpecialRequests { get; set; }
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
