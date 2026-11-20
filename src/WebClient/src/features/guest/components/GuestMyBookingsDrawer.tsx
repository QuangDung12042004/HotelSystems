import React from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeMyBookingsDrawer,
  removeGuestBookingReceipt,
} from '../../../store/guestSlice';
import { formatDateVi, formatVnd } from '../../../utils/format';
import {
  BookmarkIcon,
  CalendarIcon,
  CheckCircleIcon,
  CloseIcon,
  TrashIcon,
} from '../../../components/Icons';

export const GuestMyBookingsDrawer: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isMyBookingsOpen, myBookings } = useAppSelector((state) => state.guest);

  if (!isMyBookingsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian-950/55 backdrop-blur-sm flex justify-end"
      onClick={() => dispatch(closeMyBookingsDrawer())}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-obsidian-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-champagne-500/20 text-champagne-400 flex items-center justify-center">
              <BookmarkIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">Đơn đặt phòng của tôi</h2>
              <p className="text-xs text-slate-400">
                {myBookings.length} phiếu xác nhận đã lưu trên trình duyệt này
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch(closeMyBookingsDrawer())}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {myBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ivory-300 bg-ivory-50 p-10 text-center space-y-2.5 my-8">
              <BookmarkIcon size={26} className="mx-auto text-slate-300" />
              <p className="text-sm font-bold text-obsidian-900">
                Bạn chưa có đơn đặt phòng nào
              </p>
              <p className="text-xs text-slate-500">
                Khi bạn đặt phòng trên website ASA Grand, phiếu xác nhận sẽ tự động lưu tại đây để tiện đối chiếu khi nhận phòng.
              </p>
            </div>
          ) : (
            myBookings.map((item) => (
              <div
                key={item.bookingId}
                className="rounded-2xl border border-ivory-200 bg-ivory-50/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full mb-1.5">
                      <CheckCircleIcon size={12} />
                      {item.syncedToServer ? 'Đã xác nhận hệ thống' : 'Phiếu lưu tạm'}
                    </div>
                    <h3 className="text-sm font-bold text-obsidian-900">
                      P.{item.roomNumber} — {item.roomTypeName}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => dispatch(removeGuestBookingReceipt(item.bookingId))}
                    title="Xóa khỏi lịch sử trình duyệt"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Khách hàng</span>
                    <strong className="text-obsidian-900">{item.guestName}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>SĐT</span>
                    <span className="font-mono text-obsidian-900">{item.guestPhone}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1">
                      <CalendarIcon size={12} /> Lịch lưu trú
                    </span>
                    <span className="font-semibold text-obsidian-900 tabular-nums">
                      {formatDateVi(item.checkInDate)} → {formatDateVi(item.checkOutDate)} (
                      {item.nights} đêm)
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-ivory-200">
                    <span className="font-semibold text-obsidian-900">Tổng dự kiến</span>
                    <span className="font-mono font-extrabold text-champagne-600 tabular-nums">
                      {formatVnd(item.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="font-mono text-[10px] text-slate-400 truncate">
                  Mã đơn: {item.bookingId}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
