export enum BookingStatus {
  Pending = 1,
  Confirmed = 2,
  CheckedIn = 3,
  CheckedOut = 4,
  Cancelled = 5,
  NoShow = 6,
}

export enum FolioItemType {
  RoomCharge = 1,
  PosCharge = 2,
  Minibar = 3,
  EarlyCheckIn = 4,
  LateCheckOut = 5,
  Discount = 6,
  Tax = 7,
  Adjustment = 8,
}

export enum PaymentMethod {
  Cash = 1,
  BankTransfer = 2,
  Card = 3,
  VietQr = 4,
}

export enum PaymentType {
  Deposit = 1,
  Settlement = 2,
  Refund = 3,
}

export enum PaymentStatus {
  Verified = 1,
  PendingVerification = 2,
  Rejected = 3,
}

export const FOLIO_TYPE_LABEL: Record<FolioItemType, string> = {
  [FolioItemType.RoomCharge]: 'Tiền phòng',
  [FolioItemType.PosCharge]: 'Nhà hàng / POS',
  [FolioItemType.Minibar]: 'Minibar / Giặt ủi',
  [FolioItemType.EarlyCheckIn]: 'Nhận phòng sớm',
  [FolioItemType.LateCheckOut]: 'Trả phòng muộn',
  [FolioItemType.Discount]: 'Giảm giá',
  [FolioItemType.Tax]: 'Thuế / Phí DV',
  [FolioItemType.Adjustment]: 'Điều chỉnh',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  [PaymentMethod.Cash]: 'Tiền mặt',
  [PaymentMethod.BankTransfer]: 'Chuyển khoản',
  [PaymentMethod.Card]: 'Thẻ (POS)',
  [PaymentMethod.VietQr]: 'VietQR',
};

export const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  [PaymentType.Deposit]: 'Đặt cọc',
  [PaymentType.Settlement]: 'Thanh toán',
  [PaymentType.Refund]: 'Hoàn tiền',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  [PaymentStatus.Verified]: 'Đã xác minh',
  [PaymentStatus.PendingVerification]: 'Chờ đối soát',
  [PaymentStatus.Rejected]: 'Đã từ chối',
};

export interface FolioItemDto {
  id: string;
  type: FolioItemType;
  typeName: string;
  description: string;
  amount: number;
  referenceCode?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface PaymentDto {
  id: string;
  amount: number;
  method: PaymentMethod;
  methodName: string;
  type: PaymentType;
  typeName: string;
  status: PaymentStatus;
  statusName: string;
  transactionRef?: string | null;
  note?: string | null;
  recordedBy: string;
  paidAtUtc: string;
  verifiedBy?: string | null;
  verifiedAtUtc?: string | null;
}

export interface BookingFolioDto {
  bookingId: string;
  bookingCode: string;
  roomNumber: string;
  roomTypeName: string;
  guestName: string;
  guestPhone: string;
  status: BookingStatus;
  statusName: string;
  checkInDate: string;
  checkOutDate: string;
  totalAmount: number;
  paidAmount: number;
  pendingDepositAmount: number;
  balanceDue: number;
  items: FolioItemDto[];
  payments: PaymentDto[];
}

export interface BookingSummaryItem {
  id: string;
  bookingCode: string;
  roomId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  guestId?: string | null;
  guestName: string;
  guestPhone: string;
  guestEmail?: string | null;
  guestIdentityType?: number | null;
  guestIdentityNumber?: string | null;
  guestNationality?: string | null;
  guestIsVip?: boolean;
  adults?: number;
  children?: number;
  specialRequests?: string | null;
  checkInDate: string;
  checkOutDate: string;
  pricePerNight: number;
  posCharges: number;
  totalAmount: number;
  paidAmount?: number;
  pendingDepositAmount?: number;
  balanceDue?: number;
  status: BookingStatus;
  statusName: string;
  createdAt: string;
  checkInDeadlineUtc: string;
  holdExtensionMinutes: number;
  holdNote?: string | null;
}

export interface BookingTimelineItem {
  bookingId: string;
  bookingCode: string;
  roomId: string;
  guestName: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  status: BookingStatus;
  statusName: string;
  totalAmount: number;
  paidAmount: number;
  pendingDepositAmount: number;
  balanceDue: number;
}
