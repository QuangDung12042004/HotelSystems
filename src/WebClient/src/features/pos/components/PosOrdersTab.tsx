import React, { useState } from 'react';
import {
  useCancelPosOrderMutation,
  usePosOrdersQuery,
  useRetrySyncOrderMutation,
  useUpdatePosOrderStatusMutation,
} from '../api/posQueries';
import {
  OrderSyncStatus,
  PosOrderDto,
  PosOrderStatus,
  PosPaymentMethod,
} from '../types/pos.types';
import { formatOrderDateTime, printPosReceipt } from '../utils/posFormatters';
import { PosOrderStatusBadge, PosSyncStatusBadge } from './PosBadges';
import { formatVnd, formatVndCompact } from '../../../utils/format';
import {
  CloseIcon,
  PrinterIcon,
  RefreshIcon,
  SearchIcon,
  UtensilsIcon,
} from '../../../components/Icons';

export const PosOrdersTab: React.FC = () => {
  const [orderStatusFilter, setOrderStatusFilter] = useState<PosOrderStatus | ''>('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<PosPaymentMethod | ''>('');
  const [orderSearch, setOrderSearch] = useState<string>('');

  const [cancelTarget, setCancelTarget] = useState<PosOrderDto | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  const ordersQuery = usePosOrdersQuery({
    status: orderStatusFilter,
    paymentMethod: orderPaymentFilter,
    search: orderSearch,
    limit: 60,
  });

  const updateOrderStatusMutation = useUpdatePosOrderStatusMutation();
  const cancelOrderMutation = useCancelPosOrderMutation();
  const retrySyncMutation = useRetrySyncOrderMutation();

  const orders = ordersQuery.data ?? [];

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

  return (
    <>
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
                          <PosOrderStatusBadge status={order.status} />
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
                          <PosSyncStatusBadge
                            method={order.paymentMethod}
                            status={order.syncStatus}
                          />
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
    </>
  );
};
