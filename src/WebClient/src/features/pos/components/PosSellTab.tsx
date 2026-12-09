import React, { useMemo, useState } from 'react';
import { RoomRackItem, RoomStatus } from '../../rooms/types/room.types';
import {
  useCreatePosOrderMutation,
  usePosMenuQuery,
  usePosOrdersQuery,
  useRetrySyncOrderMutation,
} from '../api/posQueries';
import {
  MENU_CATEGORIES,
  MenuItem,
  OrderSyncStatus,
  PosOrderStatus,
  PosPaymentMethod,
} from '../types/pos.types';
import { PosOrderStatusBadge, PosSyncStatusBadge } from './PosBadges';
import { formatVnd } from '../../../utils/format';
import {
  AlertCircleIcon,
  BedIcon,
  CheckCircleIcon,
  ClockIcon,
  CoffeeIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
} from '../../../components/Icons';

interface PosSellTabProps {
  allRooms: RoomRackItem[];
  onOpenOrdersTab: () => void;
}

interface CartEntry {
  item: MenuItem;
  quantity: number;
}

export const PosSellTab: React.FC<PosSellTabProps> = ({
  allRooms,
  onOpenOrdersTab,
}) => {
  const [sellCategory, setSellCategory] = useState<string>('Tất cả');
  const [sellSearch, setSellSearch] = useState<string>('');

  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>(
    PosPaymentMethod.ChargeToRoom
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [tableNumber, setTableNumber] = useState<string>('');
  const [cashGuestName, setCashGuestName] = useState<string>('');
  const [kitchenNote, setKitchenNote] = useState<string>('');
  const [discountAmountInput, setDiscountAmountInput] = useState<string>('');

  const menuQuery = usePosMenuQuery();
  const ordersQuery = usePosOrdersQuery({ limit: 15 });
  const createOrderMutation = useCreatePosOrderMutation();
  const retrySyncMutation = useRetrySyncOrderMutation();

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

  const orders = ordersQuery.data ?? [];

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

  const canSubmit =
    cartItems.length > 0 &&
    !createOrderMutation.isPending &&
    (paymentMethod === PosPaymentMethod.Cash || Boolean(selectedRoom?.currentBookingId));

  return (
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
            onClick={onOpenOrdersTab}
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
                      <PosOrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <PosSyncStatusBadge
                          method={order.paymentMethod}
                          status={order.syncStatus}
                        />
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
  );
};
