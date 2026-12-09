import React from 'react';
import {
  OrderSyncStatus,
  PosOrderStatus,
  PosPaymentMethod,
} from '../types/pos.types';
import { AlertCircleIcon, CheckCircleIcon } from '../../../components/Icons';

export const PosOrderStatusBadge: React.FC<{ status: PosOrderStatus }> = ({ status }) => {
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

export const PosSyncStatusBadge: React.FC<{
  method: PosPaymentMethod;
  status: OrderSyncStatus;
}> = ({ method, status }) => {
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
