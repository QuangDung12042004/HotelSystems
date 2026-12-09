import React from 'react';
import { PosSummaryDto } from '../types/pos.types';
import { formatVndCompact } from '../../../utils/format';
import {
  CheckCircleIcon,
  CoffeeIcon,
  ReceiptIcon,
  RefreshIcon,
  UtensilsIcon,
} from '../../../components/Icons';

interface PosKpiStripProps {
  summary?: PosSummaryDto;
  activeKitchenCount: number;
  isRetryingAll: boolean;
  onRetryAllFailed: () => void;
}

export const PosKpiStrip: React.FC<PosKpiStripProps> = ({
  summary,
  activeKitchenCount,
  isRetryingAll,
  onRetryAllFailed,
}) => {
  return (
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
              disabled={isRetryingAll}
              onClick={onRetryAllFailed}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold transition disabled:opacity-60"
              title="Đồng bộ tất cả đơn treo phòng bị lỗi RabbitMQ sang HotelService"
            >
              <RefreshIcon size={10} />
              {isRetryingAll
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
  );
};
