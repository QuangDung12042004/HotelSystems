namespace Hotel.Application.DTOs;

public record DailyRevenueItemDto(
    string Date,
    int BookingCount,
    decimal RoomRevenue,
    decimal PosRevenue,
    decimal TotalRevenue);

public record InvoiceSummaryDto(
    Guid BookingId,
    string BookingCode,
    string RoomNumber,
    string RoomTypeName,
    string GuestName,
    string GuestPhone,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    DateTime SettledAtUtc,
    string SettledDateVn,
    decimal RoomRevenue,
    decimal PosRevenue,
    decimal TotalAmount);

public record RevenueReportDto(
    DateTime FromDate,
    DateTime ToDate,
    int TotalBookings,
    int CheckedInCount,
    int CheckedOutCount,
    int CancelledCount,
    int InvoiceCount,
    decimal TotalRoomRevenue,
    decimal TotalPosRevenue,
    decimal GrandTotalRevenue,
    decimal PendingRevenue,
    IReadOnlyList<DailyRevenueItemDto> DailyBreakdown,
    IReadOnlyList<InvoiceSummaryDto> Invoices,
    int NoShowCount = 0,
    decimal ActualCollectedRevenue = 0m,
    decimal OutstandingReceivable = 0m,
    decimal RetainedCancellationRevenue = 0m);
