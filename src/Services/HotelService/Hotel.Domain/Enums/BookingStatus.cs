namespace Hotel.Domain.Enums
{
    public enum BookingStatus
    {
        Pending = 1,    // Chờ lễ tân xác nhận
        Confirmed = 2,  // Đã xác nhận đặt phòng
        CheckedIn = 3,  // Đã nhận phòng / Đang lưu trú
        CheckedOut = 4, // Đã trả phòng
        Cancelled = 5,  // Đã hủy
        NoShow = 6      // Khách không đến (quá hạn giữ phòng)
    }
}
