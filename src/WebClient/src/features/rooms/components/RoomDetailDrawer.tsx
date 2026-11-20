import React from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeRoomDetail,
  openCheckInModal,
  openCheckOutModal,
} from '../../../store/uiSlice';
import { ROOM_STATUS_META, RoomStatus } from '../types/room.types';
import { useCleanRoomMutation } from '../api/roomQueries';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
  getInitials,
} from '../../../utils/format';
import {
  BedIcon,
  CalendarIcon,
  CloseIcon,
  LogInIcon,
  LogOutIcon,
  SparklesIcon,
  SpinnerIcon,
  UsersIcon,
} from '../../../components/Icons';

export const RoomDetailDrawer: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.selectedRoomDetail);
  const cleanMutation = useCleanRoomMutation();

  if (!room) return null;

  const meta = ROOM_STATUS_META[room.roomStatus] ?? ROOM_STATUS_META[RoomStatus.Maintenance];
  const nights = calculateNights(room.checkInDate, room.checkOutDate);
  const estimatedStayTotal = nights * room.basePricePerNight;

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian-950/50 backdrop-blur-sm flex justify-end"
      onClick={() => dispatch(closeRoomDetail())}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-obsidian-950 text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-display text-2xl font-bold tracking-tight tabular-nums">
                Phòng {room.roomNumber}
              </span>
              <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded bg-champagne-500/20 text-champagne-300 font-semibold">
                {room.roomTypeCode}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {room.roomTypeName} · Tầng {room.floor}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dispatch(closeRoomDetail())}
            aria-label="Đóng chi tiết phòng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status Banner */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-ivory-50 border border-ivory-200">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trạng thái hiện tại
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${meta.badge}`}
            >
              <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>

          {/* Room Specifications */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-ivory-200 bg-white">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                Giá niêm yết / đêm
              </div>
              <div className="text-base font-extrabold text-obsidian-900 font-mono tabular-nums">
                {formatVnd(room.basePricePerNight)}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-ivory-200 bg-white">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                Sức chứa tối đa
              </div>
              <div className="text-base font-extrabold text-obsidian-900 inline-flex items-center gap-1.5">
                <UsersIcon size={16} className="text-champagne-600" />
                {room.maxOccupancy} khách
              </div>
            </div>
          </div>

          {/* Active Booking Details */}
          {room.currentBookingId && room.currentGuestName ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
                  Thông tin khách lưu trú
                </span>
                <span className="font-mono text-xs font-bold text-rose-900 bg-white px-2.5 py-0.5 rounded-md border border-rose-200">
                  {room.currentBookingCode}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-rose-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(room.currentGuestName)}
                </div>
                <div>
                  <div className="text-sm font-bold text-rose-950">
                    {room.currentGuestName}
                  </div>
                  <div className="text-xs text-rose-700/80">Đang ở tại phòng P.{room.roomNumber}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-rose-200/70 text-xs">
                <div>
                  <div className="text-rose-700/70 flex items-center gap-1 mb-0.5">
                    <CalendarIcon size={12} /> Ngày nhận
                  </div>
                  <div className="font-bold text-rose-950 tabular-nums">
                    {formatDateVi(room.checkInDate)}
                  </div>
                </div>
                <div>
                  <div className="text-rose-700/70 flex items-center gap-1 mb-0.5">
                    <CalendarIcon size={12} /> Dự kiến trả
                  </div>
                  <div className="font-bold text-rose-950 tabular-nums">
                    {formatDateVi(room.checkOutDate)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-rose-200/70 text-xs">
                <span className="text-rose-800">Tạm tính tiền phòng ({nights} đêm)</span>
                <span className="font-mono font-bold text-rose-950 tabular-nums">
                  {formatVnd(estimatedStayTotal)}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-ivory-300 bg-ivory-50/70 p-5 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-white border border-ivory-200 text-slate-400 flex items-center justify-center mx-auto">
                <BedIcon size={18} />
              </div>
              <p className="text-xs font-semibold text-obsidian-900">
                Hiện không có khách lưu trú
              </p>
              <p className="text-[11px] text-slate-500">
                Thông tin đơn đặt phòng sẽ hiển thị tại đây ngay khi khách làm thủ tục Check-in.
              </p>
            </div>
          )}

          {/* Technical Identifiers */}
          <div className="space-y-2 pt-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Mã định danh hệ thống
            </h4>
            <div className="rounded-xl bg-ivory-50 border border-ivory-200 p-3.5 space-y-2 text-[11px] font-mono">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">RoomId</span>
                <span className="text-slate-700 truncate">{room.roomId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">RoomTypeId</span>
                <span className="text-slate-700 truncate">{room.roomTypeId}</span>
              </div>
              {room.currentBookingId && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">BookingId</span>
                  <span className="text-slate-700 truncate">{room.currentBookingId}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-5 border-t border-ivory-200 bg-ivory-50/60 flex items-center gap-3">
          {room.roomStatus === RoomStatus.Available && (
            <button
              type="button"
              onClick={() => {
                dispatch(closeRoomDetail());
                dispatch(openCheckInModal(room));
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition"
            >
              <LogInIcon size={16} />
              Làm thủ tục Check-in
            </button>
          )}

          {room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
            <button
              type="button"
              onClick={() => {
                dispatch(closeRoomDetail());
                dispatch(openCheckOutModal(room));
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition"
            >
              <LogOutIcon size={16} />
              Làm thủ tục Check-out
            </button>
          )}

          {room.roomStatus === RoomStatus.Dirty && (
            <button
              type="button"
              onClick={() =>
                cleanMutation.mutate(
                  { roomId: room.roomId, roomNumber: room.roomNumber },
                  { onSuccess: () => dispatch(closeRoomDetail()) }
                )
              }
              disabled={cleanMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold py-3 rounded-xl shadow-sm transition disabled:opacity-60"
            >
              {cleanMutation.isPending ? (
                <SpinnerIcon size={16} />
              ) : (
                <SparklesIcon size={16} />
              )}
              Xác nhận đã dọn sạch
            </button>
          )}

          <button
            type="button"
            onClick={() => dispatch(closeRoomDetail())}
            className="px-4 py-3 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-sm font-semibold text-slate-700 transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
