import React from 'react';
import { useAppDispatch } from '../../../store';
import {
  openCheckInModal,
  openCheckOutModal,
  openRoomDetail,
} from '../../../store/uiSlice';
import { ROOM_STATUS_META, RoomRackItem, RoomStatus } from '../types/room.types';
import { useCleanRoomMutation } from '../api/roomQueries';
import { formatShortDateVi, formatVndCompact } from '../../../utils/format';
import {
  LogInIcon,
  LogOutIcon,
  SparklesIcon,
  SpinnerIcon,
  UsersIcon,
} from '../../../components/Icons';

interface RoomTableProps {
  rooms: RoomRackItem[];
}

export const RoomTable: React.FC<RoomTableProps> = ({ rooms }) => {
  const dispatch = useAppDispatch();
  const cleanMutation = useCleanRoomMutation();

  return (
    <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-5">Phòng</th>
              <th className="py-3.5 px-4">Hạng phòng</th>
              <th className="py-3.5 px-4">Sức chứa</th>
              <th className="py-3.5 px-4">Giá / đêm</th>
              <th className="py-3.5 px-4">Trạng thái</th>
              <th className="py-3.5 px-4">Khách lưu trú</th>
              <th className="py-3.5 px-5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-100 text-sm">
            {rooms.map((room) => {
              const meta =
                ROOM_STATUS_META[room.roomStatus] ??
                ROOM_STATUS_META[RoomStatus.Maintenance];

              return (
                <tr
                  key={room.roomId}
                  onClick={() => dispatch(openRoomDetail(room))}
                  className="hover:bg-ivory-50/90 transition cursor-pointer"
                >
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2 h-8 rounded-full ${meta.accentBar}`} />
                      <div>
                        <div className="font-bold text-obsidian-900 tabular-nums">
                          P.{room.roomNumber}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Tầng {room.floor}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-obsidian-900">
                      {room.roomTypeName}
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase text-slate-500">
                      {room.roomTypeCode}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <UsersIcon size={14} className="text-slate-400" />
                      {room.maxOccupancy}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono font-bold text-obsidian-900 tabular-nums text-xs">
                    {formatVndCompact(room.basePricePerNight)}
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    {room.currentGuestName ? (
                      <div>
                        <div className="text-xs font-bold text-obsidian-900">
                          {room.currentGuestName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {room.currentBookingCode} · {formatShortDateVi(room.checkInDate)}→
                          {formatShortDateVi(room.checkOutDate)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>

                  <td
                    className="py-3.5 px-5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {room.roomStatus === RoomStatus.Available && (
                      <button
                        type="button"
                        onClick={() => dispatch(openCheckInModal(room))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                      >
                        <LogInIcon size={13} />
                        Check-in
                      </button>
                    )}

                    {room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
                      <button
                        type="button"
                        onClick={() => dispatch(openCheckOutModal(room))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition"
                      >
                        <LogOutIcon size={13} />
                        Check-out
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition disabled:opacity-60"
                      >
                        {cleanMutation.isPending ? (
                          <SpinnerIcon size={13} />
                        ) : (
                          <SparklesIcon size={13} />
                        )}
                        Dọn sạch
                      </button>
                    )}

                    {room.roomStatus === RoomStatus.Maintenance && (
                      <span className="text-xs text-slate-400 font-medium">Bảo trì</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
