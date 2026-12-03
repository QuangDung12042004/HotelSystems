import React, { useMemo, useState } from 'react';
import { useAppSelector } from '../../store';
import { isAdminOrManager } from '../../store/authSlice';
import { RoomRackItem, RoomStatus } from '../rooms/types/room.types';
import {
  getPosOrderStatusLabel,
  useAllPosMenuQuery,
  useCancelPosOrderMutation,
  useCreateMenuItemMutation,
  useCreatePosOrderMutation,
  useDeleteMenuItemMutation,
  usePosMenuQuery,
  usePosOrdersQuery,
  usePosSummaryQuery,
  useRetryAllFailedPosOrdersMutation,
  useRetrySyncOrderMutation,
  useToggleMenuAvailabilityMutation,
  useUpdateMenuItemMutation,
  useUpdatePosOrderStatusMutation,
} from './api/posQueries';
import {
  MENU_CATEGORIES,
  MenuItem,
  OrderSyncStatus,
  PosOrderDto,
  PosOrderStatus,
  PosPaymentMethod,
} from './types/pos.types';
import { formatVnd, formatVndCompact } from '../../utils/format';
import {
  AlertCircleIcon,
  BedIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  CoffeeIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
  SpinnerIcon,
  TrashIcon,
  UtensilsIcon,
} from '../../components/Icons';

interface PosWorkspaceViewProps {
  allRooms: RoomRackItem[];
}

interface CartEntry {
  item: MenuItem;
  quantity: number;
}

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const formatOrderDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

const printPosReceipt = (order: PosOrderDto) => {
  const win = window.open('', '_blank', 'width=420,height=720');
  if (!win) return;

  const targetPlace =
    order.paymentMethod === PosPaymentMethod.ChargeToRoom
      ? `Phòng ${order.roomNumber ?? '—'}${order.tableNumber ? ` (${order.tableNumber})` : ''}`
      : order.tableNumber
      ? order.tableNumber
      : 'Tại quầy nhà hàng';

  const rowsHtml = order.items
    .map(
      (i) => `
      <tr>
        <td style="padding:6px 0; border-bottom:1px dashed #e2e8f0;">
          <div style="font-weight:600;">${escapeHtml(i.menuItemName)}</div>
          <div style="font-size:11px; color:#64748b;">${escapeHtml(formatVnd(i.unitPrice))} × ${i.quantity}</div>
        </td>
        <td style="padding:6px 0; text-align:right; font-weight:700; border-bottom:1px dashed #e2e8f0; vertical-align:top;">
          ${escapeHtml(formatVnd(i.unitPrice * i.quantity))}
        </td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa đơn POS ${escapeHtml(order.orderCode)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f1722; margin: 20px; font-size: 13px; }
    .box { max-width: 340px; margin: 0 auto; }
    .center { text-align: center; }
    .line { border-top: 1px dashed #94a3b8; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; }
  </style>
</head>
<body>
  <div class="box">
    <div class="center">
      <div style="font-size:16px; font-weight:800; letter-spacing:1px;">ASA GRAND HOTEL</div>
      <div style="font-size:11px; color:#64748b;">ASA Ocean Dining &amp; Room Service POS</div>
    </div>
    <div class="line"></div>
    <div style="font-size:12px; line-height:1.6;">
      <div><strong>Mã đơn:</strong> ${escapeHtml(order.orderCode)}</div>
      <div><strong>Thời gian:</strong> ${escapeHtml(formatOrderDateTime(order.createdAt))}</div>
      <div><strong>Phục vụ:</strong> ${escapeHtml(targetPlace)}</div>
      ${order.guestName ? `<div><strong>Khách:</strong> ${escapeHtml(order.guestName)}</div>` : ''}
      <div><strong>Thu ngân:</strong> @${escapeHtml(order.createdBy)}</div>
      <div><strong>Thanh toán:</strong> ${order.paymentMethod === PosPaymentMethod.ChargeToRoom ? 'Treo bill vào phòng' : 'Tiền mặt tại quầy'}</div>
      ${order.note ? `<div><strong>Ghi chú bếp:</strong> ${escapeHtml(order.note)}</div>` : ''}
    </div>
    <div class="line"></div>
    <table>${rowsHtml}</table>
    <div style="margin-top:10px; font-size:12px; line-height:1.7;">
      <div style="display:flex; justify-content:space-between;">
        <span>Tạm tính:</span>
        <span>${escapeHtml(formatVnd(order.subTotal || order.totalAmount))}</span>
      </div>
      ${
        order.discountAmount > 0
          ? `<div style="display:flex; justify-content:space-between; color:#b45309;">
              <span>Giảm giá:</span>
              <span>-${escapeHtml(formatVnd(order.discountAmount))}</span>
            </div>`
          : ''
      }
      <div style="display:flex; justify-content:space-between; font-size:15px; font-weight:800; margin-top:4px;">
        <span>TỔNG CỘNG:</span>
        <span>${escapeHtml(formatVnd(order.totalAmount))}</span>
      </div>
    </div>
    <div class="line"></div>
    <div class="center" style="font-size:11px; color:#64748b;">
      Cảm ơn quý khách đã dùng bữa tại ASA Grand Hotel!
    </div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
};

export const PosWorkspaceView: React.FC<PosWorkspaceViewProps> = ({ allRooms }) => {
  const user = useAppSelector((state) => state.auth.user);
  const canManage = isAdminOrManager(user?.role);

  const [posTab, setPosTab] = useState<'sell' | 'orders' | 'menu'>('sell');

  // Sell mode filters
  const [sellCategory, setSellCategory] = useState<string>('Tất cả');
  const [sellSearch, setSellSearch] = useState<string>('');

  // Orders & Kitchen filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<PosOrderStatus | ''>('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<PosPaymentMethod | ''>('');
  const [orderSearch, setOrderSearch] = useState<string>('');

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<PosOrderDto | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  const menuQuery = usePosMenuQuery();
  const allMenuQuery = useAllPosMenuQuery(canManage && posTab === 'menu');
  const summaryQuery = usePosSummaryQuery();
  const ordersQuery = usePosOrdersQuery(
    posTab === 'orders'
      ? {
          status: orderStatusFilter,
          paymentMethod: orderPaymentFilter,
          search: orderSearch,
          limit: 60,
        }
      : { limit: 15 }
  );

  const createOrderMutation = useCreatePosOrderMutation();
  const updateOrderStatusMutation = useUpdatePosOrderStatusMutation();
  const cancelOrderMutation = useCancelPosOrderMutation();
  const retrySyncMutation = useRetrySyncOrderMutation();
  const retryAllFailedMutation = useRetryAllFailedPosOrdersMutation();
  const createMenuMutation = useCreateMenuItemMutation();
  const updateMenuMutation = useUpdateMenuItemMutation();
  const toggleMenuMutation = useToggleMenuAvailabilityMutation();
  const deleteMenuMutation = useDeleteMenuItemMutation();

  // Sell mode ticket state
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>(
    PosPaymentMethod.ChargeToRoom
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [tableNumber, setTableNumber] = useState<string>('');
  const [cashGuestName, setCashGuestName] = useState<string>('');
  const [kitchenNote, setKitchenNote] = useState<string>('');
  const [discountAmountInput, setDiscountAmountInput] = useState<string>('');

  // Menu management state
  const [menuMgmtCategoryFilter, setMenuMgmtCategoryFilter] = useState<string>('Tất cả');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Món chính');
  const [newPrice, setNewPrice] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [editMenuName, setEditMenuName] = useState('');
  const [editMenuCategory, setEditMenuCategory] = useState('Món chính');
  const [editMenuPrice, setEditMenuPrice] = useState(0);
  const [editMenuDescription, setEditMenuDescription] = useState('');

  const occupiedRooms = useMemo(
    () =>
      allRooms.filter(
        (r) => r.roomStatus === RoomStatus.Occupied && Boolean(r.currentBookingId)
      ),
    [allRooms]
  );

  const effectiveBookingId = useMemo(() => {
    if (paymentMethod !== PosPaymentMethod.ChargeToRoom) return '';
    if (occupiedRooms.some((r) => r.currentBookingId === selectedBookingId)) {
      return selectedBookingId;
    }
    return occupiedRooms[0]?.currentBookingId ?? '';
  }, [paymentMethod, occupiedRooms, selectedBookingId]);

  const selectedRoom = useMemo(
    () => occupiedRooms.find((r) => r.currentBookingId === effectiveBookingId) ?? null,
    [occupiedRooms, effectiveBookingId]
  );

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const cartSubTotal = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cartItems]
  );

  const parsedDiscount = Math.max(
    0,
    Math.min(cartSubTotal, Number(discountAmountInput || 0) || 0)
  );
  const cartFinalTotal = Math.max(0, cartSubTotal - parsedDiscount);

  const menuItems = useMemo(() => menuQuery.data ?? [], [menuQuery.data]);
  const sellCategories = useMemo(() => {
    const set = new Set<string>(MENU_CATEGORIES);
    for (const m of menuItems) {
      if (m.category) set.add(m.category);
    }
    return ['Tất cả', ...Array.from(set)];
  }, [menuItems]);

  const filteredSellMenu = useMemo(() => {
    const kw = sellSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (sellCategory !== 'Tất cả' && item.category !== sellCategory) return false;
      if (kw) {
        return (
          item.name.toLowerCase().includes(kw) ||
          item.code.toLowerCase().includes(kw) ||
          (item.description ?? '').toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [menuItems, sellCategory, sellSearch]);

  const allMenuItems = useMemo(() => allMenuQuery.data ?? [], [allMenuQuery.data]);
  const filteredAllMenu = useMemo(() => {
    if (menuMgmtCategoryFilter === 'Tất cả') return allMenuItems;
    return allMenuItems.filter((m) => m.category === menuMgmtCategoryFilter);
  }, [allMenuItems, menuMgmtCategoryFilter]);

  const orders = ordersQuery.data ?? [];
  const summary = summaryQuery.data;

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: {
          item,
          quantity: (existing?.quantity ?? 0) + 1,
        },
      };
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) => {
      const existing = prev[menuItemId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const clone = { ...prev };
        delete clone[menuItemId];
        return clone;
      }
      return {
        ...prev,
        [menuItemId]: { ...existing, quantity: nextQty },
      };
    });
  };

  const applyDiscountPercent = (percent: number) => {
    if (percent <= 0 || cartSubTotal <= 0) {
      setDiscountAmountInput('');
      return;
    }
    const amt = Math.round((cartSubTotal * percent) / 100);
    setDiscountAmountInput(String(amt));
  };

  const handleSubmitOrder = () => {
    if (cartItems.length === 0) return;
    if (paymentMethod === PosPaymentMethod.ChargeToRoom && !selectedRoom?.currentBookingId) {
      return;
    }

    createOrderMutation.mutate(
      {
        paymentMethod,
        bookingId:
          paymentMethod === PosPaymentMethod.ChargeToRoom
            ? selectedRoom?.currentBookingId ?? null
            : null,
        roomNumber:
          paymentMethod === PosPaymentMethod.ChargeToRoom
            ? selectedRoom?.roomNumber ?? null
            : null,
        tableNumber: tableNumber.trim() || null,
        guestName:
          paymentMethod === PosPaymentMethod.ChargeToRoom
            ? selectedRoom?.currentGuestName ?? null
            : cashGuestName.trim() || null,
        note: kitchenNote.trim() || null,
        discountAmount: parsedDiscount,
        items: cartItems.map((entry) => ({
          menuItemId: entry.item.id,
          quantity: entry.quantity,
        })),
      },
      {
        onSuccess: () => {
          setCart({});
          setTableNumber('');
          setCashGuestName('');
          setKitchenNote('');
          setDiscountAmountInput('');
        },
      }
    );
  };

  const handleCreateMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(newPrice);
    if (!newCode.trim() || !newName.trim() || Number.isNaN(priceNum) || priceNum < 0) return;

    createMenuMutation.mutate(
      {
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        price: priceNum,
        category: newCategory.trim() || 'Món chính',
        description: newDescription.trim() || null,
      },
      {
        onSuccess: () => {
          setNewCode('');
          setNewName('');
          setNewPrice('');
          setNewDescription('');
        },
      }
    );
  };

  const startEditMenu = (item: MenuItem) => {
    setEditingMenuId(item.id);
    setEditMenuName(item.name);
    setEditMenuCategory(item.category || 'Món chính');
    setEditMenuPrice(item.price);
    setEditMenuDescription(item.description ?? '');
  };

  const saveEditMenu = (id: string) => {
    if (!editMenuName.trim() || editMenuPrice < 0) return;
    updateMenuMutation.mutate(
      {
        id,
        name: editMenuName.trim(),
        price: editMenuPrice,
        category: editMenuCategory.trim() || 'Món chính',
        description: editMenuDescription.trim() || null,
      },
      { onSuccess: () => setEditingMenuId(null) }
    );
  };

  const handleConfirmCancelOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    cancelOrderMutation.mutate(
      {
        orderId: cancelTarget.id,
        orderCode: cancelTarget.orderCode,
        reason: cancelReason,
      },
      {
        onSuccess: () => {
          setCancelTarget(null);
          setCancelReason('');
        },
      }
    );
  };

  const renderOrderStatusBadge = (status: PosOrderStatus): React.ReactNode => {
    switch (status) {
      case PosOrderStatus.Pending:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            Chờ bếp
          </span>
        );
      case PosOrderStatus.Preparing:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 ring-1 ring-sky-200">
            Đang chế biến
          </span>
        );
      case PosOrderStatus.Served:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200">
            Đã phục vụ
          </span>
        );
      case PosOrderStatus.Completed:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircleIcon size={12} />
            Hoàn tất
          </span>
        );
      case PosOrderStatus.Cancelled:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 ring-1 ring-rose-200">
            Đã hủy
          </span>
        );
      default:
        return null;
    }
  };

  const renderSyncBadge = (
    method: PosPaymentMethod,
    status: OrderSyncStatus
  ): React.ReactNode => {
    if (method === PosPaymentMethod.Cash || status === OrderSyncStatus.NotRequired) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 ring-1 ring-slate-200">
          Tiền mặt
        </span>
      );
    }

    if (status === OrderSyncStatus.Published) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircleIcon size={12} />
          Đã đồng bộ vào phòng
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 ring-1 ring-amber-200">
        <AlertCircleIcon size={12} />
        Chờ đồng bộ lại
      </span>
    );
  };

  const canSubmit =
    cartItems.length > 0 &&
    !createOrderMutation.isPending &&
    (paymentMethod === PosPaymentMethod.Cash || Boolean(selectedRoom?.currentBookingId));

  const activeKitchenCount =
    (summary?.pendingOrders ?? 0) +
    (summary?.preparingOrders ?? 0) +
    (summary?.servedOrders ?? 0);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* KPI Strip: Today's Restaurant & Kitchen Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-obsidian-950 text-white p-5 border border-obsidian-800 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Doanh thu POS hôm nay</span>
            <ReceiptIcon size={16} className="text-champagne-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-champagne-300 tabular-nums">
            {summary ? formatVndCompact(summary.totalRevenue) : '—'}
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Tiền mặt: {summary ? formatVndCompact(summary.cashRevenue) : '—'}</span>
            <span>·</span>
            <span>Treo phòng: {summary ? formatVndCompact(summary.chargeToRoomRevenue) : '—'}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-ivory-200 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider">Bếp &amp; Đang phục vụ</span>
            <UtensilsIcon size={16} className="text-sky-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-obsidian-900 tabular-nums">
            {summary ? activeKitchenCount : '—'}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">đơn mở</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {summary
              ? `${summary.pendingOrders} chờ bếp · ${summary.preparingOrders} đang làm · ${summary.servedOrders} đã ra món`
              : 'Đang tải thống kê...'}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-ivory-200 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider">Hoàn tất &amp; Đồng bộ</span>
            <CheckCircleIcon size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-obsidian-900 tabular-nums">
            {summary ? summary.completedOrders : '—'}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">hoàn tất</span>
          </div>
          <div className="mt-2 text-[11px] flex items-center gap-2">
            <span className="text-slate-500">
              Hủy hôm nay: {summary?.cancelledOrders ?? 0}
            </span>
            {(summary?.failedSyncOrders ?? 0) > 0 && (
              <button
                type="button"
                disabled={retryAllFailedMutation.isPending}
                onClick={() => retryAllFailedMutation.mutate()}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold transition disabled:opacity-60"
                title="Đồng bộ tất cả đơn treo phòng bị lỗi RabbitMQ sang HotelService"
              >
                <RefreshIcon size={10} />
                {retryAllFailedMutation.isPending
                  ? 'Đang đồng bộ...'
                  : `Đồng bộ ngay (${summary?.failedSyncOrders})`}
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-ivory-200 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider">Món bán chạy nhất</span>
            <CoffeeIcon size={16} className="text-champagne-600" />
          </div>
          <div className="mt-2 text-sm font-bold text-obsidian-900 truncate">
            {summary?.topDishes[0]?.menuItemName ?? 'Chưa có đơn hôm nay'}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
            {summary?.topDishes[0]
              ? `${summary.topDishes[0].totalQuantity} phần · ${formatVndCompact(summary.topDishes[0].totalRevenue)}`
              : 'Dữ liệu cập nhật theo ngày'}
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-ivory-200 shadow-soft">
          <button
            type="button"
            onClick={() => setPosTab('sell')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              posTab === 'sell'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'text-slate-600 hover:text-obsidian-900'
            }`}
          >
            <CoffeeIcon size={14} />
            Bán hàng (POS)
          </button>

          <button
            type="button"
            onClick={() => setPosTab('orders')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              posTab === 'orders'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'text-slate-600 hover:text-obsidian-900'
            }`}
          >
            <UtensilsIcon size={14} />
            Bếp &amp; Quản lý đơn
            {activeKitchenCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-champagne-500 text-obsidian-950 text-[10px] font-extrabold tabular-nums">
                {activeKitchenCount}
              </span>
            )}
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setPosTab('menu')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                posTab === 'menu'
                  ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'text-slate-600 hover:text-obsidian-900'
              }`}
            >
              <SlidersIcon size={14} />
              Quản lý thực đơn
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            menuQuery.refetch();
            ordersQuery.refetch();
            summaryQuery.refetch();
            if (canManage && posTab === 'menu') allMenuQuery.refetch();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-50 text-xs font-semibold text-obsidian-900 shadow-soft transition"
        >
          <RefreshIcon
            size={14}
            className={
              menuQuery.isFetching || ordersQuery.isFetching
                ? 'animate-spin text-champagne-600'
                : ''
            }
          />
          Đồng bộ POS
        </button>
      </div>

      {/* TAB 1: MENU MANAGEMENT */}
      {posTab === 'menu' && canManage ? (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-obsidian-900">
              Thêm món ăn / thức uống mới vào thực đơn
            </h2>

            <form
              onSubmit={handleCreateMenuItem}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Mã món *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: HS-03"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs font-mono uppercase bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Danh mục
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                >
                  {MENU_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Tên món *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Cà phê sữa đá"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Đơn giá (VNĐ) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  required
                  placeholder="35000"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Mô tả món ăn
                </label>
                <input
                  type="text"
                  placeholder="Nguyên liệu, hương vị..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>

              <div className="sm:col-span-12 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={createMenuMutation.isPending}
                  className="py-2.5 px-5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60 transition"
                >
                  {createMenuMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <PlusIcon size={14} className="text-champagne-400" />
                  )}
                  Thêm món vào thực đơn
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
            <div className="px-6 py-4 border-b border-ivory-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-obsidian-900">
                  Danh sách toàn bộ thực đơn ({filteredAllMenu.length}/{allMenuItems.length} món)
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['Tất cả', ...MENU_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMenuMgmtCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      menuMgmtCategoryFilter === cat
                        ? 'bg-obsidian-900 text-champagne-200'
                        : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {allMenuQuery.isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Đang tải thực đơn...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5 font-semibold">Mã món</th>
                      <th className="py-3 px-4 font-semibold">Danh mục</th>
                      <th className="py-3 px-4 font-semibold">Tên món &amp; Mô tả</th>
                      <th className="py-3 px-4 font-semibold text-right">Đơn giá</th>
                      <th className="py-3 px-4 font-semibold">Trạng thái</th>
                      <th className="py-3 px-5 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-100">
                    {filteredAllMenu.map((item) => {
                      const isRowEditing = editingMenuId === item.id;
                      return (
                        <tr key={item.id} className="hover:bg-ivory-50/70 transition">
                          <td className="py-3 px-5 font-mono font-bold text-obsidian-900 whitespace-nowrap">
                            {item.code}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {isRowEditing ? (
                              <select
                                value={editMenuCategory}
                                onChange={(e) => setEditMenuCategory(e.target.value)}
                                className="rounded-lg border border-ivory-300 px-2 py-1.5 text-xs outline-none focus:border-obsidian-900"
                              >
                                {MENU_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-ivory-100 text-obsidian-800 text-[11px] font-semibold">
                                {item.category || 'Món chính'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 min-w-[220px]">
                            {isRowEditing ? (
                              <div className="space-y-1.5">
                                <input
                                  type="text"
                                  value={editMenuName}
                                  onChange={(e) => setEditMenuName(e.target.value)}
                                  className="w-full max-w-xs rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs outline-none focus:border-obsidian-900"
                                />
                                <input
                                  type="text"
                                  placeholder="Mô tả ngắn..."
                                  value={editMenuDescription}
                                  onChange={(e) => setEditMenuDescription(e.target.value)}
                                  className="w-full max-w-xs rounded-lg border border-ivory-300 px-2.5 py-1 text-[11px] outline-none focus:border-obsidian-900"
                                />
                              </div>
                            ) : (
                              <div>
                                <div className="font-semibold text-obsidian-900">{item.name}</div>
                                {item.description && (
                                  <div className="text-[11px] text-slate-400 line-clamp-1">
                                    {item.description}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                            {isRowEditing ? (
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={editMenuPrice}
                                onChange={(e) => setEditMenuPrice(Number(e.target.value))}
                                className="w-28 rounded-lg border border-ivory-300 px-2.5 py-1.5 text-xs text-right outline-none focus:border-obsidian-900"
                              />
                            ) : (
                              formatVnd(item.price)
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={toggleMenuMutation.isPending}
                              onClick={() =>
                                toggleMenuMutation.mutate({
                                  id: item.id,
                                  name: item.name,
                                  isAvailable: !item.isAvailable,
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                                item.isAvailable
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              {item.isAvailable ? 'Đang bán' : 'Tạm ẩn'}
                            </button>
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            {isRowEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={updateMenuMutation.isPending}
                                  onClick={() => saveEditMenu(item.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-obsidian-900 text-white font-semibold"
                                >
                                  <CheckIcon size={12} />
                                  Lưu
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMenuId(null)}
                                  className="p-1.5 rounded-lg border border-ivory-200 text-slate-500 hover:bg-ivory-100"
                                >
                                  <CloseIcon size={12} />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditMenu(item)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-ivory-200 text-slate-700 hover:bg-ivory-100 font-semibold transition"
                                >
                                  <SlidersIcon size={12} />
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  disabled={deleteMenuMutation.isPending}
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        `Xóa vĩnh viễn món "${item.name}"? (Nếu món đã có trong hóa đơn cũ, hãy dùng Tạm ẩn)`
                                      )
                                    ) {
                                      deleteMenuMutation.mutate({ id: item.id, name: item.name });
                                    }
                                  }}
                                  title="Xóa món ăn"
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition"
                                >
                                  <TrashIcon size={13} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : posTab === 'orders' ? (
        /* TAB 2: KITCHEN & ORDER OPERATIONS */
        <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
          <div className="px-6 py-4 border-b border-ivory-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <UtensilsIcon size={17} className="text-champagne-600" />
              <div>
                <h3 className="text-sm font-bold text-obsidian-900">
                  Bảng điều phối Bếp &amp; Lịch sử đơn POS
                </h3>
                <p className="text-[11px] text-slate-500">
                  Cập nhật tiến độ chế biến, in hóa đơn POS, gửi lại RabbitMQ hoặc hủy đơn hợp lệ
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-52">
                <SearchIcon
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Mã đơn, P., bàn, khách..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-xs outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>

              <select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(
                    e.target.value ? (Number(e.target.value) as PosOrderStatus) : ''
                  )
                }
                className="px-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-xs font-semibold text-obsidian-900 outline-none"
              >
                <option value="">Tất cả trạng thái</option>
                <option value={PosOrderStatus.Pending}>Chờ bếp</option>
                <option value={PosOrderStatus.Preparing}>Đang chế biến</option>
                <option value={PosOrderStatus.Served}>Đã phục vụ</option>
                <option value={PosOrderStatus.Completed}>Hoàn tất</option>
                <option value={PosOrderStatus.Cancelled}>Đã hủy</option>
              </select>

              <select
                value={orderPaymentFilter}
                onChange={(e) =>
                  setOrderPaymentFilter(
                    e.target.value ? (Number(e.target.value) as PosPaymentMethod) : ''
                  )
                }
                className="px-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50 text-xs font-semibold text-obsidian-900 outline-none"
              >
                <option value="">Mọi hình thức</option>
                <option value={PosPaymentMethod.ChargeToRoom}>Treo phòng</option>
                <option value={PosPaymentMethod.Cash}>Tiền mặt</option>
              </select>
            </div>
          </div>

          {ordersQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">Đang tải danh sách đơn POS...</div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Không tìm thấy đơn hàng nào khớp bộ lọc.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-ivory-50 text-slate-500 uppercase tracking-wider text-[11px] border-b border-ivory-200">
                    <th className="py-3 px-5 font-semibold">Mã đơn / Thời gian</th>
                    <th className="py-3 px-4 font-semibold">Món &amp; Ghi chú bếp</th>
                    <th className="py-3 px-4 font-semibold">Vị trí / Khách</th>
                    <th className="py-3 px-4 font-semibold">Trạng thái bếp</th>
                    <th className="py-3 px-4 font-semibold">Đồng bộ Hotel</th>
                    <th className="py-3 px-4 font-semibold text-right">Tổng tiền</th>
                    <th className="py-3 px-5 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-100">
                  {orders.map((order) => {
                    const summaryText = order.items
                      .map((i) => `${i.menuItemName} ×${i.quantity}`)
                      .join(', ');
                    const isCancelled = order.status === PosOrderStatus.Cancelled;
                    const isCompleted = order.status === PosOrderStatus.Completed;
                    const isSyncedRoomCharge =
                      order.paymentMethod === PosPaymentMethod.ChargeToRoom &&
                      order.syncStatus === OrderSyncStatus.Published;
                    const canRetry =
                      !isCancelled &&
                      order.paymentMethod === PosPaymentMethod.ChargeToRoom &&
                      order.syncStatus === OrderSyncStatus.PublishFailed;

                    const nextStatusAction =
                      order.status === PosOrderStatus.Pending
                        ? { next: PosOrderStatus.Preparing, label: 'Nhận chế biến' }
                        : order.status === PosOrderStatus.Preparing
                        ? { next: PosOrderStatus.Served, label: 'Đã ra món' }
                        : order.status === PosOrderStatus.Served
                        ? { next: PosOrderStatus.Completed, label: 'Hoàn tất' }
                        : null;

                    return (
                      <tr
                        key={order.id}
                        className={`transition ${
                          isCancelled ? 'bg-rose-50/25 opacity-80' : 'hover:bg-ivory-50/70'
                        }`}
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <div className="font-mono font-bold text-obsidian-900">
                            {order.orderCode}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                            {formatOrderDateTime(order.createdAt)} · @{order.createdBy}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="text-slate-800 font-medium" title={summaryText}>
                            {summaryText || '—'}
                          </div>
                          {order.note && (
                            <div className="mt-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/70 rounded px-2 py-0.5 inline-block">
                              Ghi chú: {order.note}
                            </div>
                          )}
                          {order.cancelReason && (
                            <div className="mt-1 text-[11px] text-rose-700">
                              Lý do hủy: {order.cancelReason}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-obsidian-900">
                            {order.paymentMethod === PosPaymentMethod.ChargeToRoom
                              ? `Treo phòng P.${order.roomNumber ?? '—'}`
                              : order.tableNumber || 'Tại quầy'}
                          </div>
                          {(order.tableNumber || order.guestName) && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {order.paymentMethod === PosPaymentMethod.ChargeToRoom &&
                              order.tableNumber
                                ? `${order.tableNumber} · `
                                : ''}
                              {order.guestName || ''}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {renderOrderStatusBadge(order.status)}
                            {nextStatusAction && (
                              <button
                                type="button"
                                disabled={updateOrderStatusMutation.isPending}
                                onClick={() =>
                                  updateOrderStatusMutation.mutate({
                                    orderId: order.id,
                                    orderCode: order.orderCode,
                                    status: nextStatusAction.next,
                                  })
                                }
                                className="px-2 py-0.5 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 text-white text-[10px] font-semibold transition"
                              >
                                → {nextStatusAction.label}
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {renderSyncBadge(order.paymentMethod, order.syncStatus)}
                            {canRetry && (
                              <button
                                type="button"
                                disabled={retrySyncMutation.isPending}
                                onClick={() =>
                                  retrySyncMutation.mutate({
                                    orderId: order.id,
                                    orderCode: order.orderCode,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-semibold transition"
                              >
                                <RefreshIcon size={10} />
                                Gửi lại
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div
                            className={`font-mono font-bold tabular-nums ${
                              isCancelled ? 'line-through text-slate-400' : 'text-obsidian-900'
                            }`}
                          >
                            {formatVnd(order.totalAmount)}
                          </div>
                          {order.discountAmount > 0 && (
                            <div className="text-[10px] text-amber-700 tabular-nums">
                              Giảm {formatVndCompact(order.discountAmount)}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => printPosReceipt(order)}
                              title="In phiếu bếp / hóa đơn POS"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ivory-200 text-slate-700 hover:bg-ivory-100 text-[11px] font-semibold transition"
                            >
                              <PrinterIcon size={12} />
                              In bill
                            </button>

                            {!isCancelled && !isCompleted && (
                              <button
                                type="button"
                                disabled={isSyncedRoomCharge}
                                onClick={() => {
                                  setCancelTarget(order);
                                  setCancelReason('');
                                }}
                                title={
                                  isSyncedRoomCharge
                                    ? 'Đơn đã đồng bộ công nợ sang HotelService nên không thể tự hủy tại POS'
                                    : 'Hủy đơn hàng POS'
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold transition"
                              >
                                Hủy
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        /* TAB 3: SELL MODE (MENU + TICKET) */
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Restaurant Menu */}
            <section className="lg:col-span-7 xl:col-span-8 bg-white rounded-2xl border border-ivory-200 shadow-soft p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-ivory-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-obsidian-950 text-champagne-400 flex items-center justify-center shrink-0">
                    <CoffeeIcon size={19} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-obsidian-900">
                      Thực đơn Nhà hàng &amp; Room Service
                    </h2>
                    <p className="text-xs text-slate-500">
                      Chọn món theo danh mục để lên phiếu bếp hoặc treo bill trực tiếp về phòng
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-56">
                  <SearchIcon
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={sellSearch}
                    onChange={(e) => setSellSearch(e.target.value)}
                    placeholder="Tìm tên món, mã món..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
                  />
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {sellCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSellCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                      sellCategory === cat
                        ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                        : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {menuQuery.isLoading && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-ivory-200 p-4 space-y-3 animate-pulse bg-ivory-50/50"
                    >
                      <div className="h-4 w-20 bg-ivory-200 rounded" />
                      <div className="h-5 w-3/4 bg-ivory-200 rounded" />
                      <div className="h-8 w-full bg-ivory-200 rounded-lg" />
                    </div>
                  ))}
                </div>
              )}

              {menuQuery.isError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-5 text-center space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                    <AlertCircleIcon size={20} />
                  </div>
                  <h3 className="text-sm font-bold text-rose-950">
                    Không thể tải thực đơn từ FoodOrder Service (POS)
                  </h3>
                  <p className="text-xs text-rose-700 max-w-md mx-auto">
                    {(menuQuery.error as Error).message} — Vui lòng kiểm tra FoodOrder.API (cổng 5200) và ApiGateway (cổng 5000).
                  </p>
                  <button
                    type="button"
                    onClick={() => menuQuery.refetch()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 text-white text-xs font-semibold hover:bg-obsidian-800 transition"
                  >
                    <RefreshIcon size={13} />
                    Thử lại
                  </button>
                </div>
              )}

              {!menuQuery.isLoading && !menuQuery.isError && filteredSellMenu.length === 0 && (
                <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-50 p-8 text-center text-xs text-slate-500">
                  Không có món ăn nào khớp danh mục hoặc từ khóa hiện tại.
                </div>
              )}

              {!menuQuery.isLoading && !menuQuery.isError && filteredSellMenu.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredSellMenu.map((item) => {
                    const qtyInCart = cart[item.id]?.quantity ?? 0;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition ${
                          qtyInCart > 0
                            ? 'border-champagne-400 bg-champagne-100/20 shadow-sm'
                            : 'border-ivory-200 bg-white hover:border-ivory-300'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-obsidian-900/5 text-obsidian-800">
                                {item.code}
                              </span>
                              <span className="text-[11px] font-semibold text-champagne-600">
                                {item.category || 'Món chính'}
                              </span>
                            </div>
                            {qtyInCart > 0 && (
                              <span className="text-[11px] font-bold text-champagne-600 bg-champagne-100 px-2 py-0.5 rounded-full">
                                Đã chọn ×{qtyInCart}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-obsidian-900">{item.name}</h3>
                          {item.description && (
                            <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-3 border-t border-ivory-100">
                          <span className="font-mono text-base font-extrabold text-obsidian-900 tabular-nums">
                            {formatVnd(item.price)}
                          </span>

                          {qtyInCart === 0 ? (
                            <button
                              type="button"
                              onClick={() => addToCart(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold transition"
                            >
                              <PlusIcon size={14} className="text-champagne-400" />
                              Thêm món
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 bg-white border border-ivory-300 rounded-xl p-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, -1)}
                                className="w-7 h-7 rounded-lg hover:bg-ivory-100 font-bold text-obsidian-900 transition"
                                aria-label={`Giảm số lượng ${item.name}`}
                              >
                                −
                              </button>
                              <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                {qtyInCart}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, 1)}
                                className="w-7 h-7 rounded-lg bg-obsidian-900 text-white hover:bg-obsidian-800 font-bold transition"
                                aria-label={`Tăng số lượng ${item.name}`}
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Order Ticket & Payment */}
            <aside className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden sticky top-24">
              <div className="px-5 py-4 bg-obsidian-950 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-champagne-500/20 text-champagne-400 flex items-center justify-center">
                    <ReceiptIcon size={16} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold">Phiếu gọi món POS</h2>
                    <p className="text-[11px] text-slate-400">
                      {cartItems.length} món đã chọn
                    </p>
                  </div>
                </div>

                {cartItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCart({});
                      setDiscountAmountInput('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200 font-semibold"
                  >
                    <TrashIcon size={13} />
                    Xóa hết
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                {/* Cart Items */}
                {cartItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-ivory-300 bg-ivory-50/70 p-6 text-center text-xs text-slate-500">
                    Chọn món ở thực đơn bên trái để lên phiếu gọi món.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {cartItems.map(({ item, quantity }) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ivory-50 border border-ivory-200/80"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-obsidian-900 truncate">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {formatVnd(item.price)} × {quantity}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-bold text-obsidian-900 tabular-nums">
                            {formatVnd(item.price * quantity)}
                          </span>
                          <div className="inline-flex items-center border border-ivory-300 rounded-lg bg-white">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, -1)}
                              className="px-2 py-0.5 text-xs font-bold hover:bg-ivory-100"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, 1)}
                              className="px-2 py-0.5 text-xs font-bold hover:bg-ivory-100"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Payment Method */}
                <div className="space-y-2 pt-2 border-t border-ivory-200">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Hình thức thanh toán
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod(PosPaymentMethod.ChargeToRoom)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                        paymentMethod === PosPaymentMethod.ChargeToRoom
                          ? 'border-champagne-500 bg-champagne-100/50 text-obsidian-900 ring-1 ring-champagne-400'
                          : 'border-ivory-200 bg-white text-slate-600 hover:bg-ivory-50'
                      }`}
                    >
                      <BedIcon size={14} className="text-champagne-600" />
                      Treo vào phòng
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod(PosPaymentMethod.Cash)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                        paymentMethod === PosPaymentMethod.Cash
                          ? 'border-obsidian-900 bg-obsidian-900 text-white'
                          : 'border-ivory-200 bg-white text-slate-600 hover:bg-ivory-50'
                      }`}
                    >
                      <ReceiptIcon size={14} />
                      Tiền mặt
                    </button>
                  </div>
                </div>

                {/* Occupied Room or Cash Table Info */}
                {paymentMethod === PosPaymentMethod.ChargeToRoom ? (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Chọn phòng đang lưu trú (Checked-In)
                    </label>

                    {occupiedRooms.length === 0 ? (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                        Hiện chưa có phòng nào đang ở (`Occupied`). Vui lòng Check-in khách trước hoặc chọn thanh toán Tiền mặt.
                      </div>
                    ) : (
                      <select
                        value={effectiveBookingId}
                        onChange={(e) => setSelectedBookingId(e.target.value)}
                        className="w-full rounded-xl border border-ivory-300 bg-ivory-50/60 px-3 py-2.5 text-xs font-semibold text-obsidian-900 focus:bg-white focus:border-champagne-500 outline-none"
                      >
                        {occupiedRooms.map((room) => (
                          <option
                            key={room.currentBookingId!}
                            value={room.currentBookingId!}
                          >
                            P.{room.roomNumber} — {room.currentGuestName} ({room.currentBookingCode})
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="Bàn / vị trí phục vụ (tuỳ chọn: Room Service, Bàn 04...)"
                      className="w-full rounded-xl border border-ivory-200 bg-ivory-50/60 px-3 py-2 text-xs focus:bg-white focus:border-obsidian-900 outline-none"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="Số bàn (VD: Bàn 05, Bar...)"
                      className="w-full rounded-xl border border-ivory-200 bg-ivory-50/60 px-3 py-2 text-xs focus:bg-white focus:border-obsidian-900 outline-none"
                    />
                    <input
                      type="text"
                      value={cashGuestName}
                      onChange={(e) => setCashGuestName(e.target.value)}
                      placeholder="Tên khách (nếu có)"
                      className="w-full rounded-xl border border-ivory-200 bg-ivory-50/60 px-3 py-2 text-xs focus:bg-white focus:border-obsidian-900 outline-none"
                    />
                  </div>
                )}

                {/* Kitchen Note & Discount */}
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={kitchenNote}
                    onChange={(e) => setKitchenNote(e.target.value)}
                    placeholder="Ghi chú bếp (VD: Ít đường, không hành, mang lên lúc 19h)"
                    className="w-full rounded-xl border border-ivory-200 bg-ivory-50/60 px-3 py-2 text-xs focus:bg-white focus:border-obsidian-900 outline-none"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[0, 5, 10, 15].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyDiscountPercent(pct)}
                          className="px-2 py-1 rounded-lg border border-ivory-200 bg-ivory-50 hover:bg-champagne-100 text-[11px] font-semibold text-obsidian-800 transition"
                        >
                          {pct === 0 ? '0%' : `-${pct}%`}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={cartSubTotal || undefined}
                      step={5000}
                      value={discountAmountInput}
                      onChange={(e) => setDiscountAmountInput(e.target.value)}
                      placeholder="Giảm giá VNĐ"
                      className="w-32 rounded-xl border border-ivory-200 bg-ivory-50/60 px-2.5 py-1.5 text-xs font-mono text-right focus:bg-white focus:border-obsidian-900 outline-none"
                    />
                  </div>
                </div>

                {/* Totals */}
                <div className="rounded-xl bg-obsidian-900 text-white p-4 space-y-1.5">
                  {parsedDiscount > 0 && (
                    <>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Tạm tính</span>
                        <span className="font-mono tabular-nums">{formatVnd(cartSubTotal)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-champagne-300">
                        <span>Giảm giá ưu đãi</span>
                        <span className="font-mono tabular-nums">
                          -{formatVnd(parsedDiscount)}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-xs text-slate-300 font-medium">Tổng thanh toán POS</span>
                    <span className="font-mono text-lg font-extrabold text-champagne-400 tabular-nums">
                      {formatVnd(cartFinalTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={handleSubmitOrder}
                  className="btn-gold-shimmer w-full py-3 rounded-xl bg-champagne-500 hover:bg-champagne-600 disabled:opacity-50 disabled:cursor-not-allowed text-obsidian-950 text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
                >
                  {createOrderMutation.isPending ? (
                    <SpinnerIcon size={16} />
                  ) : (
                    <CheckCircleIcon size={16} />
                  )}
                  {createOrderMutation.isPending
                    ? 'Đang xử lý đơn...'
                    : paymentMethod === PosPaymentMethod.ChargeToRoom
                    ? 'Tạo đơn & Treo bill vào phòng'
                    : 'Xác nhận thu tiền mặt'}
                </button>
              </div>
            </aside>
          </div>

          {/* Quick Recent Orders Preview under Sell Tab */}
          <section className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
            <div className="px-6 py-4 border-b border-ivory-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ClockIcon size={17} className="text-champagne-600" />
                <h3 className="text-sm font-bold text-obsidian-900">
                  Đơn POS vừa tạo gần đây
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPosTab('orders')}
                className="text-xs font-semibold text-champagne-600 hover:text-obsidian-900 transition"
              >
                Mở Bảng điều phối Bếp &amp; Lọc chi tiết →
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Chưa có đơn hàng POS nào được tạo.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50 text-slate-500 uppercase tracking-wider text-[11px] border-b border-ivory-200">
                      <th className="py-2.5 px-5 font-semibold">Mã đơn</th>
                      <th className="py-2.5 px-4 font-semibold">Món đã gọi</th>
                      <th className="py-2.5 px-4 font-semibold">Bàn / Phòng</th>
                      <th className="py-2.5 px-4 font-semibold">Trạng thái bếp</th>
                      <th className="py-2.5 px-4 font-semibold">Đồng bộ</th>
                      <th className="py-2.5 px-5 font-semibold text-right">Tổng tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-100">
                    {orders.slice(0, 6).map((order) => (
                      <tr key={order.id} className="hover:bg-ivory-50/70 transition">
                        <td className="py-3 px-5 font-mono font-bold text-obsidian-900 whitespace-nowrap">
                          {order.orderCode}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                          {order.items.map((i) => `${i.menuItemName} ×${i.quantity}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-semibold text-obsidian-900">
                          {order.paymentMethod === PosPaymentMethod.ChargeToRoom
                            ? `P.${order.roomNumber ?? '—'}`
                            : order.tableNumber || 'Tại quầy'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {renderOrderStatusBadge(order.status)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {renderSyncBadge(order.paymentMethod, order.syncStatus)}
                            {order.status !== PosOrderStatus.Cancelled &&
                              order.paymentMethod === PosPaymentMethod.ChargeToRoom &&
                              order.syncStatus === OrderSyncStatus.PublishFailed && (
                                <button
                                  type="button"
                                  disabled={retrySyncMutation.isPending}
                                  onClick={() =>
                                    retrySyncMutation.mutate({
                                      orderId: order.id,
                                      orderCode: order.orderCode,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-semibold transition"
                                >
                                  <RefreshIcon size={10} />
                                  Gửi lại
                                </button>
                              )}
                          </div>
                        </td>
                        <td className="py-3 px-5 text-right font-mono font-bold text-obsidian-900 tabular-nums whitespace-nowrap">
                          {formatVnd(order.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Cancel Order Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/60 backdrop-blur-sm"
          onClick={() => setCancelTarget(null)}
        >
          <form
            onSubmit={handleConfirmCancelOrder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-ivory-200 shadow-elevated p-6 space-y-4 animate-scale-in"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-obsidian-900">
                  Hủy đơn POS {cancelTarget.orderCode}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tổng giá trị: {formatVnd(cancelTarget.totalAmount)}. Hành động này sẽ cập nhật doanh thu POS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-ivory-100"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Lý do hủy đơn
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="VD: Khách đổi món, nhập nhầm số lượng..."
                className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-xs outline-none focus:border-obsidian-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-xl border border-ivory-300 text-xs font-semibold text-slate-600 hover:bg-ivory-50"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={cancelOrderMutation.isPending}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                {cancelOrderMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
