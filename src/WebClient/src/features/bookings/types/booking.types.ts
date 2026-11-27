export enum BookingStatus {
  Pending = 1,
  Confirmed = 2,
  CheckedIn = 3,
  CheckedOut = 4,
  Cancelled = 5,
}

export interface BookingSummaryItem {
  id: string;
  bookingCode: string;
  roomId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  guestName: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  pricePerNight: number;
  posCharges: number;
  totalAmount: number;
  status: BookingStatus;
  statusName: string;
  createdAt: string;
  checkInDeadlineUtc: string;
  holdExtensionMinutes: number;
  holdNote?: string | null;
}
