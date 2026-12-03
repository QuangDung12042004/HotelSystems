import { BookingStatus } from '../../bookings/types/booking.types';

export enum IdentityType {
  Cccd = 1,
  Passport = 2,
}

export interface GuestSummaryItem {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  identityType?: IdentityType | null;
  identityTypeName?: string | null;
  identityNumber?: string | null;
  nationality: string;
  dateOfBirth?: string | null;
  isVip: boolean;
  notes?: string | null;
  createdAt: string;
}

export interface GuestBookingHistoryItem {
  bookingId: string;
  bookingCode: string;
  roomNumber: string;
  roomTypeName: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  totalAmount: number;
  status: BookingStatus;
  statusName: string;
  createdAt: string;
}

export interface GuestDetailItem extends GuestSummaryItem {
  totalStaysCount: number;
  totalSpent: number;
  bookings: GuestBookingHistoryItem[];
}

export interface UpdateGuestPayload {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  identityType?: IdentityType | null;
  identityNumber?: string | null;
  nationality?: string;
  dateOfBirth?: string | null;
  isVip: boolean;
  notes?: string | null;
}
