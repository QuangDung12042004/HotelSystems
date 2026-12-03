namespace Hotel.Domain.Enums
{
    public enum PaymentStatus
    {
        Verified = 1,            // Đã xác minh / Tiền đã vào két hoặc tài khoản
        PendingVerification = 2, // Khách khai báo chuyển khoản online, chờ lễ tân đối soát
        Rejected = 3             // Lễ tân từ chối (không nhận được tiền / sai thông tin)
    }
}
