import React, { useMemo, useState } from 'react';
import { useAppDispatch } from '../../store';
import { openCheckInModalWithDate } from '../../store/uiSlice';
import { useBookingTimelineQuery } from './api/bookingQueries';
import { BookingStatus, BookingTimelineItem } from './types/booking.types';
import { BookingFolioModal } from './components/BookingFolioModal';
import { ROOM_STATUS_META, RoomRackItem, RoomStatus } from '../rooms/types/room.types';
import { formatDateVi, formatVnd, toDateInputValue } from '../../utils/format';
import {
  AlertCircleIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from '../../components/Icons';

interface RoomTimelineViewProps {
  allRooms: RoomRackItem[];
}

const WEEKDAY_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const addDaysIso = (isoDate: string, days: number): string => {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

const toUtcDayMs = (dateInput: string): number => {
  const datePart = dateInput.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
};

const diffDaysUtc = (fromIso: string, toIso: string): number => {
  return Math.round((toUtcDayMs(toIso) - toUtcDayMs(fromIso)) / 86400000);
};

const BAR_STYLE: Record<
  BookingStatus,
  { bg: string; label: string; dot: string }
> = {
  [BookingStatus.Pending]: {
    bg: 'bg-amber-100/95 border-amber-400 text-amber-950 hover:bg-amber-200',
    label: 'Chờ duyệt',
    dot: 'bg-amber-500',
  },
  [BookingStatus.Confirmed]: {
    bg: 'bg-indigo-100/95 border-indigo-400 text-indigo-950 hover:bg-indigo-200',
    label: 'Đã xác nhận',
    dot: 'bg-indigo-600',
  },
  [BookingStatus.CheckedIn]: {
    bg: 'bg-emerald-100/95 border-emerald-500 text-emerald-950 hover:bg-emerald-200',
    label: 'Đang lưu trú',
    dot: 'bg-emerald-600',
  },
  [BookingStatus.CheckedOut]: {
    bg: 'bg-slate-200/90 border-slate-400 text-slate-800 hover:bg-slate-300',
    label: 'Đã trả phòng',
    dot: 'bg-slate-500',
  },
  [BookingStatus.Cancelled]: {
    bg: 'bg-rose-100 border-rose-300 text-rose-800',
    label: 'Đã hủy',
    dot: 'bg-rose-500',
  },
  [BookingStatus.NoShow]: {
    bg: 'bg-orange-100 border-orange-300 text-orange-800',
    label: 'Không đến',
    dot: 'bg-orange-500',
  },
};

export const RoomTimelineView: React.FC<RoomTimelineViewProps> = ({ allRooms }) => {
  const dispatch = useAppDispatch();
  const todayIso = useMemo(() => toDateInputValue(new Date()), []);

  const [startDate, setStartDate] = useState<string>(() => toDateInputValue(new Date()));
  const [daysSpan, setDaysSpan] = useState<14 | 30>(14);
  const [floorFilter, setFloorFilter] = useState<number | null>(null);
  const [keyword, setKeyword] = useState('');
  const [folioBookingId, setFolioBookingId] = useState<string | null>(null);

  const endDate = useMemo(() => addDaysIso(startDate, daysSpan), [startDate, daysSpan]);
  const timelineQuery = useBookingTimelineQuery(startDate, endDate);

  const dayColumns = useMemo(() => {
    return Array.from({ length: daysSpan }, (_, idx) => {
      const iso = addDaysIso(startDate, idx);
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
      const weekdayIdx = dt.getUTCDay();
      return {
        iso,
        dayLabel: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
        weekday: WEEKDAY_VN[weekdayIdx],
        isWeekend: weekdayIdx === 0 || weekdayIdx === 6,
        isToday: iso === todayIso,
        isPast: iso < todayIso,
      };
    });
  }, [startDate, daysSpan, todayIso]);

  const availableFloors = useMemo(() => {
    const set = new Set<number>(allRooms.map((r) => r.floor));
    return Array.from(set).sort((a, b) => a - b);
  }, [allRooms]);

  const bookingsByRoom = useMemo(() => {
    const map = new Map<string, BookingTimelineItem[]>();
    for (const item of timelineQuery.data ?? []) {
      const list = map.get(item.roomId) ?? [];
      list.push(item);
      map.set(item.roomId, list);
    }
    return map;
  }, [timelineQuery.data]);

  const filteredRooms = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return [...allRooms]
      .filter((r) => {
        if (floorFilter !== null && r.floor !== floorFilter) return false;
        if (!kw) return true;
        const roomMatch =
          r.roomNumber.toLowerCase().includes(kw) ||
          r.roomTypeName.toLowerCase().includes(kw) ||
          r.roomTypeCode.toLowerCase().includes(kw);
        if (roomMatch) return true;
        const roomBookings = bookingsByRoom.get(r.roomId) ?? [];
        return roomBookings.some(
          (b) =>
            b.guestName.toLowerCase().includes(kw) ||
            b.bookingCode.toLowerCase().includes(kw) ||
            b.guestPhone.includes(kw)
        );
      })
      .sort((a, b) =>
        a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
      );
  }, [allRooms, floorFilter, keyword, bookingsByRoom]);

  const cellMinWidthPx = daysSpan === 14 ? 64 : 44;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Date Navigation */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-ivory-200 bg-ivory-50 p-0.5">
              <button
                type="button"
                onClick={() => setStartDate((prev) => addDaysIso(prev, -7))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-obsidian-900 hover:bg-white transition"
              >
                <ChevronLeftIcon size={14} />
                Tuần trước
              </button>
              <button
                type="button"
                onClick={() => setStartDate(todayIso)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-champagne-700 hover:bg-white transition"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => setStartDate((prev) => addDaysIso(prev, 7))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-obsidian-900 hover:bg-white transition"
              >
                Tuần sau
                <ChevronRightIcon size={14} />
              </button>
            </div>

            <div className="inline-flex rounded-xl border border-ivory-200 bg-ivory-50 p-0.5">
              {([14, 30] as const).map((span) => (
                <button
                  key={span}
                  type="button"
                  onClick={() => setDaysSpan(span)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    daysSpan === span
                      ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                      : 'text-slate-600 hover:text-obsidian-900'
                  }`}
                >
                  {span} ngày
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 px-2">
              <CalendarIcon size={14} className="text-champagne-600" />
              <span className="tabular-nums">
                {formatDateVi(startDate)} → {formatDateVi(addDaysIso(endDate, -1))}
              </span>
            </div>
          </div>

          {/* Floor + Search + Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={floorFilter ?? ''}
              onChange={(e) =>
                setFloorFilter(e.target.value ? Number(e.target.value) : null)
              }
              className="rounded-xl border border-ivory-200 bg-ivory-50/70 px-3 py-2 text-xs font-semibold text-obsidian-900 outline-none focus:border-obsidian-900"
            >
              <option value="">Tất cả tầng ({allRooms.length})</option>
              {availableFloors.map((f) => (
                <option key={f} value={f}>
                  Tầng {f}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <SearchIcon
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm phòng, khách, mã BK..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
              />
            </div>

            <button
              type="button"
              onClick={() => timelineQuery.refetch()}
              className="p-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-100 text-slate-600 transition"
              title="Làm mới lịch phòng"
            >
              <RefreshIcon
                size={15}
                className={timelineQuery.isFetching ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-ivory-100 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            {(
              [
                BookingStatus.Pending,
                BookingStatus.Confirmed,
                BookingStatus.CheckedIn,
                BookingStatus.CheckedOut,
              ] as const
            ).map((st) => (
              <span key={st} className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                <span className={`w-2.5 h-2.5 rounded-sm ${BAR_STYLE[st].dot}`} />
                {BAR_STYLE[st].label}
              </span>
            ))}
          </div>
          <span className="text-slate-500">
            Bấm vào <strong>thanh đặt phòng</strong> để xem Folio · Bấm vào <strong>ô trống</strong> để tạo đơn nhanh
          </span>
        </div>
      </div>

      {/* Error State */}
      {timelineQuery.isError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircleIcon size={16} />
          <span>{(timelineQuery.error as Error).message}</span>
        </div>
      )}

      {/* Tape Chart Matrix */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <div style={{ minWidth: `${210 + daysSpan * cellMinWidthPx}px` }}>
            {/* Header Row */}
            <div className="flex border-b border-ivory-200 bg-ivory-50 sticky top-0 z-20">
              <div className="w-[210px] shrink-0 sticky left-0 z-30 bg-ivory-50 border-r border-ivory-200 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Phòng ({filteredRooms.length})
              </div>
              <div
                className="flex-1 grid"
                style={{ gridTemplateColumns: `repeat(${daysSpan}, minmax(0, 1fr))` }}
              >
                {dayColumns.map((col) => (
                  <div
                    key={col.iso}
                    className={`py-2 px-1 text-center border-r border-ivory-100 last:border-r-0 ${
                      col.isToday
                        ? 'bg-champagne-100/80 text-obsidian-950 font-extrabold ring-1 ring-inset ring-champagne-400/60'
                        : col.isWeekend
                          ? 'bg-ivory-100/60 text-slate-700'
                          : 'text-slate-600'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider opacity-75">
                      {col.weekday}
                    </div>
                    <div className="text-xs font-mono tabular-nums">{col.dayLabel}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Room Rows */}
            {filteredRooms.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Không có phòng nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              <div className="divide-y divide-ivory-100">
                {filteredRooms.map((room) => {
                  const roomMeta =
                    ROOM_STATUS_META[room.roomStatus] ??
                    ROOM_STATUS_META[RoomStatus.Maintenance];
                  const roomBookings = bookingsByRoom.get(room.roomId) ?? [];
                  const isMaintenance = room.roomStatus === RoomStatus.Maintenance;

                  return (
                    <div key={room.roomId} className="flex hover:bg-ivory-50/40 transition">
                      {/* Sticky Room Label */}
                      <div className="w-[210px] shrink-0 sticky left-0 z-10 bg-white border-r border-ivory-200 px-4 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${roomMeta.dotClass}`}
                              title={roomMeta.label}
                            />
                            <span className="font-bold text-xs text-obsidian-900">
                              P.{room.roomNumber}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              T{room.floor}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {room.roomTypeName}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {formatVnd(room.basePricePerNight).replace(/\s?₫/, '')}
                        </span>
                      </div>

                      {/* Day Grid + Booking Bars Overlay */}
                      <div className="flex-1 relative min-h-[54px]">
                        {/* Clickable Empty Day Cells */}
                        <div
                          className="grid h-full"
                          style={{
                            gridTemplateColumns: `repeat(${daysSpan}, minmax(0, 1fr))`,
                          }}
                        >
                          {dayColumns.map((col) => {
                            const canBookCell = !col.isPast && !isMaintenance;
                            return (
                              <button
                                key={col.iso}
                                type="button"
                                disabled={!canBookCell}
                                onClick={() => {
                                  if (!canBookCell) return;
                                  dispatch(
                                    openCheckInModalWithDate({
                                      room,
                                      checkInDate: col.iso,
                                    })
                                  );
                                }}
                                title={
                                  isMaintenance
                                    ? `P.${room.roomNumber} đang bảo trì`
                                    : col.isPast
                                      ? 'Ngày đã qua'
                                      : `Đặt P.${room.roomNumber} nhận phòng ${col.dayLabel}`
                                }
                                className={`group h-full min-h-[54px] border-r border-ivory-100 last:border-r-0 flex items-center justify-center transition ${
                                  col.isToday
                                    ? 'bg-champagne-100/20'
                                    : col.isWeekend
                                      ? 'bg-ivory-50/50'
                                      : ''
                                } ${
                                  canBookCell
                                    ? 'hover:bg-emerald-50/70 cursor-pointer'
                                    : 'cursor-default'
                                }`}
                              >
                                {canBookCell && (
                                  <span className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold shadow-sm transition">
                                    <PlusIcon size={10} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Booking Bars Overlay */}
                        {roomBookings.map((bk) => {
                          const rawStart = diffDaysUtc(startDate, bk.checkInDate);
                          const rawEnd = diffDaysUtc(startDate, bk.checkOutDate);
                          const clippedLeft = Math.max(0, rawStart);
                          const clippedRight = Math.min(daysSpan, rawEnd);
                          const span = clippedRight - clippedLeft;
                          if (span <= 0) return null;

                          const startsBefore = rawStart < 0;
                          const endsAfter = rawEnd > daysSpan;
                          const style =
                            BAR_STYLE[bk.status] ?? BAR_STYLE[BookingStatus.Confirmed];

                          const leftPct = (clippedLeft / daysSpan) * 100;
                          const widthPct = (span / daysSpan) * 100;

                          return (
                            <button
                              key={bk.bookingId}
                              type="button"
                              onClick={() => setFolioBookingId(bk.bookingId)}
                              title={`${bk.bookingCode} · ${bk.guestName} (${bk.guestPhone})\n${formatDateVi(bk.checkInDate)} → ${formatDateVi(bk.checkOutDate)}\nTổng: ${formatVnd(bk.totalAmount)} · Còn lại: ${formatVnd(bk.balanceDue)}`}
                              style={{
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                              }}
                              className={`absolute top-1.5 bottom-1.5 z-10 border px-2 flex items-center justify-between gap-1 text-left shadow-sm transition cursor-pointer overflow-hidden ${style.bg} ${
                                startsBefore ? 'rounded-l-none border-l-dashed' : 'rounded-l-lg'
                              } ${endsAfter ? 'rounded-r-none border-r-dashed' : 'rounded-r-lg'}`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 text-[11px] font-bold truncate leading-tight">
                                  {startsBefore && <span className="text-[9px]">◀</span>}
                                  <span className="truncate">{bk.guestName}</span>
                                </div>
                                <div className="text-[10px] font-mono opacity-80 truncate leading-tight">
                                  {bk.bookingCode}
                                  {endsAfter ? ' ▶' : ''}
                                </div>
                              </div>
                              {bk.pendingDepositAmount > 0 && (
                                <span
                                  className="shrink-0 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
                                  title={`Có cọc VietQR chờ đối soát: ${formatVnd(bk.pendingDepositAmount)}`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Booking Folio & Payment Verification Modal */}
      <BookingFolioModal
        bookingId={folioBookingId}
        onClose={() => setFolioBookingId(null)}
      />
    </div>
  );
};
