export interface DailyRevenueItem {
  date: string;
  bookingCount: number;
  roomRevenue: number;
  posRevenue: number;
  totalRevenue: number;
}

export interface InvoiceSummaryItem {
  bookingId: string;
  bookingCode: string;
  roomNumber: string;
  roomTypeName: string;
  guestName: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  settledAtUtc: string;
  settledDateVn: string;
  roomRevenue: number;
  posRevenue: number;
  totalAmount: number;
}

export interface RevenueReportData {
  fromDate: string;
  toDate: string;
  totalBookings: number;
  checkedInCount: number;
  checkedOutCount: number;
  cancelledCount: number;
  invoiceCount: number;
  totalRoomRevenue: number;
  totalPosRevenue: number;
  grandTotalRevenue: number;
  pendingRevenue: number;
  dailyBreakdown: DailyRevenueItem[];
  invoices: InvoiceSummaryItem[];
  noShowCount?: number;
  actualCollectedRevenue?: number;
  outstandingReceivable?: number;
  retainedCancellationRevenue?: number;
}
