export enum PosPaymentMethod {
  Cash = 1,
  ChargeToRoom = 2,
}

export enum OrderSyncStatus {
  NotRequired = 0,
  Published = 1,
  PublishFailed = 2,
}

export enum PosOrderStatus {
  Pending = 1,
  Preparing = 2,
  Served = 3,
  Completed = 4,
  Cancelled = 5,
}

export const MENU_CATEGORIES = [
  'Khai vị',
  'Món chính',
  'Hải sản',
  'Đồ uống',
  'Tráng miệng',
] as const;

export interface MenuItem {
  id: string;
  code: string;
  name: string;
  category: string;
  description?: string | null;
  price: number;
  isAvailable: boolean;
}

export interface PosOrderItemDto {
  id: string;
  posOrderId: string;
  menuItemId: string;
  menuItemName: string;
  unitPrice: number;
  quantity: number;
}

export interface PosOrderDto {
  id: string;
  orderCode: string;
  bookingId: string | null;
  roomNumber: string | null;
  tableNumber: string | null;
  guestName: string | null;
  note: string | null;
  paymentMethod: PosPaymentMethod;
  status: PosOrderStatus;
  subTotal: number;
  discountAmount: number;
  totalAmount: number;
  syncStatus: OrderSyncStatus;
  cancelReason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
  items: PosOrderItemDto[];
}

export interface CreatePosOrderPayload {
  paymentMethod: PosPaymentMethod;
  bookingId: string | null;
  roomNumber: string | null;
  tableNumber?: string | null;
  guestName?: string | null;
  note?: string | null;
  discountAmount?: number;
  items: Array<{ menuItemId: string; quantity: number }>;
}

export interface CreatePosOrderResponse {
  id: string;
  orderCode: string;
  subTotal: number;
  discountAmount: number;
  totalAmount: number;
  status: PosOrderStatus;
  paymentMethod: string;
  syncStatus: string;
  warning?: string | null;
}

export interface PosOrdersFilterParams {
  status?: PosOrderStatus | '';
  paymentMethod?: PosPaymentMethod | '';
  search?: string;
  limit?: number;
}

export interface PosTopDishDto {
  menuItemId: string;
  menuItemName: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface PosSummaryDto {
  fromDateVn: string;
  toDateVn: string;
  totalRevenue: number;
  cashRevenue: number;
  chargeToRoomRevenue: number;
  totalDiscount: number;
  totalOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  servedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  failedSyncOrders: number;
  topDishes: PosTopDishDto[];
}

export interface CreateMenuItemPayload {
  code: string;
  name: string;
  price: number;
  category?: string | null;
  description?: string | null;
}

export interface UpdateMenuItemPayload {
  id: string;
  name: string;
  price: number;
  category?: string | null;
  description?: string | null;
}
