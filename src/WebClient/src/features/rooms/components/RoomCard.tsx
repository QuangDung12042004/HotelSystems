import React from 'react';
import { useAppDispatch } from '../../../store';
import {
  openCheckInModal,
  openCheckOutModal,
  openRoomDetail,
} from '../../../store/uiSlice';
import { ROOM_STATUS_META, RoomRackItem, RoomStatus } from '../types/room.types';
import { useCleanRoomMutation } from '../api/roomQueries';
import {
  calculateNights,
  formatShortDateVi,
  formatVndCompact,
  getInitials,
} from '../../../utils/format';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  LogInIcon,
  LogOutIcon,
  SparklesIcon,
  SpinnerIcon,
  UsersIcon,
  WrenchIcon,
} from '../../../components/Icons';

interface RoomCardProps {
  room: RoomRackItem;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room }) => {
  const dispatch = useAppDispatch();
  const cleanMutation = useCleanRoomMutation();

  const meta = ROOM_STATUS_META[room.roomStatus] ?? ROOM_STATUS_META[RoomStatus.Maintenance];
  const stayNights = calculateNights(room.checkInDate, room.checkOutDate);

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border shadow-soft hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between ${meta.cardTint} ${meta.border}`}
    >
      {/* Top Semantic Accent Strip */}
      <div className={`h-1 w-full ${meta.accentBar}`} />

      <div className="p-5 flex-1 flex flex-col">
        {/* Card Header: Room Number + Status Pill */}
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="flex items-baseline gap-2">
            <button
              type="button"
              onClick={() => dispatch(openRoomDetail(room))}
              className="text-2xl font-extrabold tracking-tight text-obsidian-900 tabular-nums hover:text-champagne-600 transition flex items-center gap-1"
            >
              P.{room.roomNumber}
            </button>
            <span className="text-[11px] font-semibold text-slate-400 bg-ivory-100 px-2 py-0.5 rounded-md tabular-nums">
              Tầng {room.floor}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${meta.badge}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${meta.dot} ${
                room.roomStatus === RoomStatus.Occupied || room.roomStatus === RoomStatus.Dirty
                  ? 'animate-pulse'
                  : ''
              }`}
            />
            {meta.shortLabel}
          </span>
        </div>

        {/* Room Type & Specs */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-obsidian-900 truncate">
              {room.roomTypeName}
            </h3>
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-obsidian-900/5 text-obsidian-800 shrink-0">
              {room.roomTypeCode}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
              <UsersIcon size={14} className="text-slate-400" />
              Tối đa {room.maxOccupancy} khách
            </span>
            <span className="font-mono font-bold text-obsidian-900 tabular-nums">
              {formatVndCompact(room.basePricePerNight)}
              <span className="font-sans font-normal text-slate-400 text-[11px]"> / đêm</span>
            </span>
          </div>
        </div>

        {/* Active Stay Guest Panel (when Occupied) */}
        {room.roomStatus === RoomStatus.Occupied && room.currentGuestName ? (
          <div className="mt-auto mb-4 p-3 rounded-xl bg-rose-50/75 border border-rose-200/70 space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {getInitials(room.currentGuestName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-rose-950 truncate">
                  {room.currentGuestName}
                </p>
                <p className="font-mono text-[10px] text-rose-700/80 truncate">
                  {room.currentBookingCode || 'Đang lưu trú'}
                </p>
              </div>
            </div>
            {(room.checkInDate || room.checkOutDate) && (
              <div className="flex items-center justify-between text-[11px] text-rose-800/90 pt-1.5 border-t border-rose-200/60 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <CalendarIcon size={12} />
                  {formatShortDateVi(room.checkInDate)} → {formatShortDateVi(room.checkOutDate)}
                </span>
                <span className="font-semibold">{stayNights} đêm</span>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-auto mb-4 px-3 py-2.5 rounded-xl bg-ivory-50 border border-ivory-200/70 text-[11px] text-slate-500">
            {room.roomStatus === RoomStatus.Available &&
              'Phòng đã kiểm tra sạch sẽ, sẵn sàng đón khách ngay.'}
            {room.roomStatus === RoomStatus.Dirty &&
              'Khách vừa trả phòng — cần xác nhận dọn buồng trước khi nhận khách.'}
            {room.roomStatus === RoomStatus.Maintenance &&
              'Phòng đang tạm khóa để bảo trì kỹ thuật.'}
            {room.roomStatus === RoomStatus.Occupied &&
              'Phòng đang ở trạng thái có khách.'}
          </div>
        )}

        {/* Action Footer */}
        <div className="pt-3 border-t border-ivory-200/80 flex items-center gap-2">
          {room.roomStatus === RoomStatus.Available && (
            <button
              type="button"
              onClick={() => dispatch(openCheckInModal(room))}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-sm transition"
            >
              <LogInIcon size={14} />
              Nhận khách
            </button>
          )}

          {room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
            <button
              type="button"
              onClick={() => dispatch(openCheckOutModal(room))}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-sm transition"
            >
              <LogOutIcon size={14} />
              Trả phòng
            </button>
          )}

          {room.roomStatus === RoomStatus.Dirty && (
            <button
              type="button"
              onClick={() =>
                cleanMutation.mutate({
                  roomId: room.roomId,
                  roomNumber: room.roomNumber,
                })
              }
              disabled={cleanMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-sm transition"
            >
              {cleanMutation.isPending ? (
                <SpinnerIcon size={14} />
              ) : (
                <SparklesIcon size={14} />
              )}
              {cleanMutation.isPending ? 'Đang cập nhật...' : 'Đã dọn sạch'}
            </button>
          )}

          {room.roomStatus === RoomStatus.Maintenance && (
            <div className="flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-100 text-slate-500 text-xs font-semibold py-2.5 px-3 rounded-xl">
              <WrenchIcon size={14} />
              Đang bảo trì
            </div>
          )}

          <button
            type="button"
            onClick={() => dispatch(openRoomDetail(room))}
            title="Xem chi tiết phòng"
            aria-label={`Xem chi tiết phòng ${room.roomNumber}`}
            className="p-2.5 rounded-xl border border-ivory-200 text-slate-500 hover:text-obsidian-900 hover:bg-ivory-100 transition shrink-0"
          >
            <ArrowUpRightIcon size={15} />
          </button>
        </div>
      </div>
    </article>
  );
};
