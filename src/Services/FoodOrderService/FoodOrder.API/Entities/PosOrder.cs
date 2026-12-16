namespace FoodOrder.API.Entities;

public enum PosPaymentMethod
{
    Cash = 1,          // Khách trả tiền mặt tại nhà hàng (không gửi sang Hotel)
    ChargeToRoom = 2   // Treo bill vào phòng đang ở (bắn RabbitMQ sang Hotel)
}

public enum OrderSyncStatus
{
    NotRequired = 0,   // Đơn tiền mặt, không cần đồng bộ
    Published = 1,     // Đã đẩy thành công lên RabbitMQ
    PublishFailed = 2  // Lỗi kết nối RabbitMQ, cần gửi lại
}

public enum PosOrderStatus
{
    Pending = 1,       // Chờ bếp tiếp nhận
    Preparing = 2,     // Đang chế biến
    Served = 3,        // Đã phục vụ tại bàn / phòng
    Completed = 4,     // Hoàn tất
    Cancelled = 5      // Đã hủy
}

public class PosOrder
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public string OrderCode { get; private set; } = string.Empty;
    public Guid? BookingId { get; private set; }
    public string? RoomNumber { get; private set; }
    public string? TableNumber { get; private set; }
    public string? GuestName { get; private set; }
    public string? Note { get; private set; }
    public PosPaymentMethod PaymentMethod { get; private set; }
    public PosOrderStatus Status { get; private set; } = PosOrderStatus.Pending;
    public decimal SubTotal { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal TotalAmount { get; private set; }
    public OrderSyncStatus SyncStatus { get; private set; }
    public string? CancelReason { get; private set; }
    public string CreatedBy { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; private set; }

    public List<PosOrderItem> Items { get; private set; } = new();

    private PosOrder() { }

    public PosOrder(
        PosPaymentMethod paymentMethod,
        Guid? bookingId,
        string? roomNumber,
        string createdBy,
        List<PosOrderItem> items,
        string? tableNumber = null,
        string? guestName = null,
        string? note = null,
        decimal discountAmount = 0)
    {
        if (items.Count == 0)
            throw new ArgumentException("Đơn hàng phải có ít nhất 1 món ăn.");

        if (paymentMethod == PosPaymentMethod.ChargeToRoom && (!bookingId.HasValue || bookingId == Guid.Empty))
            throw new ArgumentException("Đơn treo vào phòng bắt buộc phải có BookingId hợp lệ.");

        decimal subTotal = items.Sum(i => i.UnitPrice * i.Quantity);
        if (discountAmount < 0 || discountAmount > subTotal)
            throw new ArgumentException("Số tiền giảm giá phải từ 0 đến tổng tạm tính của đơn hàng.");

        DateTime vnNow = DateTime.UtcNow.AddHours(7);
        OrderCode = $"POS-{vnNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
        PaymentMethod = paymentMethod;
        BookingId = paymentMethod == PosPaymentMethod.ChargeToRoom ? bookingId : null;
        RoomNumber = string.IsNullOrWhiteSpace(roomNumber) ? null : roomNumber.Trim();
        TableNumber = string.IsNullOrWhiteSpace(tableNumber) ? null : tableNumber.Trim();
        GuestName = string.IsNullOrWhiteSpace(guestName) ? null : guestName.Trim();
        Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "unknown" : createdBy.Trim();
        Items = items;
        SubTotal = subTotal;
        DiscountAmount = discountAmount;
        TotalAmount = subTotal - discountAmount;
        Status = PosOrderStatus.Pending;
        SyncStatus = paymentMethod == PosPaymentMethod.Cash
            ? OrderSyncStatus.NotRequired
            : OrderSyncStatus.PublishFailed; // Sẽ đổi sang Published sau khi bắn RabbitMQ thành công
    }

    public void MarkAsPublished()
    {
        SyncStatus = OrderSyncStatus.Published;
        UpdatedAt = DateTime.UtcNow;
    }

    public void MarkAsPublishFailed()
    {
        SyncStatus = OrderSyncStatus.PublishFailed;
        UpdatedAt = DateTime.UtcNow;
    }

    public void UpdateStatus(PosOrderStatus newStatus)
    {
        if (Status == PosOrderStatus.Cancelled)
            throw new InvalidOperationException("Không thể thay đổi trạng thái của đơn hàng đã hủy.");

        if (Status == PosOrderStatus.Completed)
            throw new InvalidOperationException("Đơn hàng đã hoàn tất, không thể chuyển trạng thái khác.");

        if (newStatus == PosOrderStatus.Cancelled)
            throw new ArgumentException("Vui lòng sử dụng thao tác hủy đơn riêng.");

        if (!Enum.IsDefined(typeof(PosOrderStatus), newStatus))
            throw new ArgumentException("Trạng thái đơn POS không hợp lệ.");

        Status = newStatus;
        UpdatedAt = DateTime.UtcNow;
    }

    public void Cancel(string? reason, bool allowPublishedRoomRefund = false)
    {
        if (Status == PosOrderStatus.Cancelled)
            throw new InvalidOperationException("Đơn hàng đã được hủy trước đó.");

        if (Status == PosOrderStatus.Completed)
            throw new InvalidOperationException("Không thể hủy đơn hàng đã hoàn tất.");

        if (!allowPublishedRoomRefund &&
            PaymentMethod == PosPaymentMethod.ChargeToRoom &&
            SyncStatus == OrderSyncStatus.Published)
        {
            throw new InvalidOperationException(
                "Đơn treo phòng này đã đồng bộ sang hóa đơn khách sạn (RabbitMQ) nên không thể tự hủy tại POS. Vui lòng điều chỉnh khi Check-out tại Lễ tân.");
        }

        Status = PosOrderStatus.Cancelled;
        CancelReason = string.IsNullOrWhiteSpace(reason) ? "Nhân viên hủy đơn" : reason.Trim();
        UpdatedAt = DateTime.UtcNow;
    }
}

public class PosOrderItem
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid PosOrderId { get; private set; }
    public Guid MenuItemId { get; private set; }
    public string MenuItemName { get; private set; } = string.Empty;
    public decimal UnitPrice { get; private set; }
    public int Quantity { get; private set; }

    private PosOrderItem() { }

    public PosOrderItem(Guid menuItemId, string menuItemName, decimal unitPrice, int quantity)
    {
        if (quantity <= 0)
            throw new ArgumentException("Số lượng món phải lớn hơn 0.");

        MenuItemId = menuItemId;
        MenuItemName = menuItemName;
        UnitPrice = unitPrice;
        Quantity = quantity;
    }
}
