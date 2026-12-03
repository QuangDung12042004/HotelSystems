export enum RoomStatus {
  Available = 1,
  Occupied = 2,
  Dirty = 3,
  Maintenance = 4,
}

// Khớp 100% với RoomRackDto.cs từ Stored Procedure sp_GetRoomRack
export interface RoomRackItem {
  roomId: string;
  roomNumber: string;
  floor: number;
  basePricePerNight: number;
  roomStatus: RoomStatus;
  roomStatusName: string;
  roomTypeId: string;
  roomTypeCode: string;
  roomTypeName: string;
  maxOccupancy: number;
  currentBookingId: string | null;
  currentBookingCode: string | null;
  currentGuestName: string | null;
  checkInDate: string | null;
  checkOutDate: string | null;
  currentPosCharges?: number;
  currentTotalAmount?: number;
}

export interface RoomTypeOption {
  id: string;
  code: string;
  name: string;
  maxOccupancy: number;
  defaultPricePerNight: number;
}

export interface CreateRoomPayload {
  roomNumber: string;
  floor: number;
  roomTypeId: string;
  basePricePerNight: number;
}

export interface CreateRoomTypePayload {
  code: string;
  name: string;
  maxOccupancy: number;
  defaultPricePerNight: number;
}

export interface CreateBookingCheckInPayload {
  roomId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  adults?: number;
  children?: number;
  specialRequests?: string;
  checkInDate: string;
  checkOutDate: string;
  checkInImmediately: boolean;
  identityType?: number;
  identityNumber?: string;
  nationality?: string;
}

export interface CheckOutPayload {
  bookingId: string;
  additionalPosCharges: number;
  paymentMethod?: number;
  transactionRef?: string;
}

export const ROOM_STATUS_META: Record<
  RoomStatus,
  {
    label: string;
    shortLabel: string;
    dot: string;
    badge: string;
    accentBar: string;
    cardTint: string;
    border: string;
    ring: string;
  }
> = {
  [RoomStatus.Available]: {
    label: 'Trống — Sẵn sàng',
    shortLabel: 'Trống',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
    accentBar: 'bg-emerald-500',
    cardTint: 'bg-white',
    border: 'border-ivory-200 hover:border-emerald-300',
    ring: 'ring-emerald-500/20',
  },
  [RoomStatus.Occupied]: {
    label: 'Đang có khách',
    shortLabel: 'Có khách',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80',
    accentBar: 'bg-rose-500',
    cardTint: 'bg-white',
    border: 'border-rose-200/70 hover:border-rose-300',
    ring: 'ring-rose-500/20',
  },
  [RoomStatus.Dirty]: {
    label: 'Chờ dọn phòng',
    shortLabel: 'Chờ dọn',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
    accentBar: 'bg-amber-500',
    cardTint: 'bg-white',
    border: 'border-amber-200/70 hover:border-amber-300',
    ring: 'ring-amber-500/20',
  },
  [RoomStatus.Maintenance]: {
    label: 'Đang bảo trì',
    shortLabel: 'Bảo trì',
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    accentBar: 'bg-slate-400',
    cardTint: 'bg-slate-50/70',
    border: 'border-slate-200 hover:border-slate-300',
    ring: 'ring-slate-400/20',
  },
};
