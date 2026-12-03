import React, { useMemo, useState } from 'react';
import { useAppDispatch } from '../../store';
import { openCheckOutModal, setActiveSection } from '../../store/uiSlice';
import { useBookingsQuery } from '../bookings/api/bookingQueries';
import { BookingFolioModal } from '../bookings/components/BookingFolioModal';
import {
  StayOperationsModal,
  StayOperationTarget,
} from '../bookings/components/StayOperationsModal';
import { BookingStatus, BookingSummaryItem } from '../bookings/types/booking.types';
import { RoomRackItem } from '../rooms/types/room.types';
import { formatDateVi, formatVnd, formatVndCompact } from '../../utils/format';
import {
  AlertCircleIcon,
  BedIcon,
  CheckCircleIcon,
  ClockIcon,
  CoffeeIcon,
  LogOutIcon,
  ReceiptIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
  StarIcon,
  UsersIcon,
} from '../../components/Icons';

interface ActiveStaysWorkspaceViewProps {
  allRooms: RoomRackItem[];
}

const getStayDueTag = (
  checkOutIso: string
): { label: string; cls: string; isDueOrOverdue: boolean } | null => {
  const checkOut = new Date(checkOutIso);
  if (Number.isNaN(checkOut.getTime())) return null;

  const now = new Date();
  const todayKey = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const checkOutKey = new Date(
    checkOut.getFullYear(),
    checkOut.getMonth(),
    checkOut.getDate()
  ).getTime();

  if (checkOutKey < todayKey) {
    return {
      label: 'Quá hạn trả phòng',
      cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
      isDueOrOverdue: true,
    };
  }
  if (checkOutKey === todayKey) {
    return {
      label: 'Trả phòng hôm nay',
      cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
      isDueOrOverdue: true,
    };
  }
  return null;
};

export const ActiveStaysWorkspaceView: React.FC<ActiveStaysWorkspaceViewProps> = ({
  allRooms,
}) => {
  const dispatch = useAppDispatch();
  const [keyword, setKeyword] = useState('');
  const [floorFilter, setFloorFilter] = useState<number | null>(null);
  const [onlyWithBalance, setOnlyWithBalance] = useState(false);

  const [folioBookingId, setFolioBookingId] = useState<string | null>(null);
  const [stayOpTarget, setStayOpTarget] = useState<StayOperationTarget | null>(null);

  // Truy vấn trực tiếp toàn bộ đơn đang lưu trú (CheckedIn = 3)
  const activeQuery = useBookingsQuery(BookingStatus.CheckedIn, '');

  const allActiveStays = useMemo(() => activeQuery.data ?? [], [activeQuery.data]);

  const availableFloors = useMemo(() => {
    const set = new Set<number>(allActiveStays.map((b) => b.floor));
    return Array.from(set).sort((a, b) => a - b);
  }, [allActiveStays]);

  const displayedStays = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return allActiveStays
      .filter((b) => {
        if (floorFilter !== null && b.floor !== floorFilter) return false;
        const balance = b.balanceDue ?? b.totalAmount - (b.paidAmount ?? 0);
        if (onlyWithBalance && balance <= 0) return false;
        if (!kw) return true;
        return (
          b.roomNumber.toLowerCase().includes(kw) ||
          b.guestName.toLowerCase().includes(kw) ||
          b.guestPhone.toLowerCase().includes(kw) ||
          b.bookingCode.toLowerCase().includes(kw) ||
          b.roomTypeName.toLowerCase().includes(kw)
        );
      })
      .sort((a, b) =>
        a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
      );
  }, [allActiveStays, floorFilter, onlyWithBalance, keyword]);

  const metrics = useMemo(() => {
    let totalBalance = 0;
    let totalPaid = 0;
    let totalPos = 0;

    for (const b of allActiveStays) {
      const paid = b.paidAmount ?? 0;
      const balance = b.balanceDue ?? Math.max(0, b.totalAmount - paid);
      totalBalance += Math.max(0, balance);
      totalPaid += paid;
      totalPos += b.posCharges ?? 0;
    }

    return {
      count: allActiveStays.length,
      totalBalance,
      totalPaid,
      totalPos,
    };
  }, [allActiveStays]);

  const roomByBookingOrNumber = useMemo(() => {
    const byBooking = new Map<string, RoomRackItem>();
    const byNumber = new Map<string, RoomRackItem>();
    for (const r of allRooms) {
      if (r.currentBookingId) byBooking.set(r.currentBookingId, r);
      byNumber.set(r.roomNumber, r);
    }
    return { byBooking, byNumber };
  }, [allRooms]);

  const handleQuickCheckout = (booking: BookingSummaryItem) => {
    const matchedRoom =
      roomByBookingOrNumber.byBooking.get(booking.id) ??
      roomByBookingOrNumber.byNumber.get(booking.roomNumber);

    if (matchedRoom) {
      dispatch(openCheckOutModal(matchedRoom));
    } else {
      setFolioBookingId(booking.id);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-obsidian-950 text-white p-5 border border-obsidian-800 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Phòng đang có khách</span>
            <BedIcon size={16} className="text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-emerald-300 tabular-nums">
            {metrics.count}{' '}
            <span className="text-xs font-sans font-semibold text-slate-400">phòng</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Đang lưu trú &amp; phát sinh hóa đơn trực tiếp
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-amber-200/80 shadow-soft">
          <div className="flex items-center justify-between text-xs text-amber-800">
            <span className="font-semibold uppercase tracking-wider">Tổng còn phải thu</span>
            <ReceiptIcon size={16} className="text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
            {formatVndCompact(metrics.totalBalance)}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Dư nợ dự kiến cần tất toán khi Check-out
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-emerald-200/80 shadow-soft">
          <div className="flex items-center justify-between text-xs text-emerald-800">
            <span className="font-semibold uppercase tracking-wider">Đã thu / Khách cọc trước</span>
            <CheckCircleIcon size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatVndCompact(metrics.totalPaid)}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Bao gồm cọc VietQR &amp; thanh toán tại quầy
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-ivory-200 shadow-soft">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider">Dịch vụ POS treo phòng</span>
            <CoffeeIcon size={16} className="text-champagne-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-obsidian-900 tabular-nums">
            {formatVndCompact(metrics.totalPos)}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Cộng tự động từ Nhà hàng / Room Service
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFloorFilter(null)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              floorFilter === null
                ? 'bg-obsidian-900 text-champagne-200'
                : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
            }`}
          >
            Tất cả tầng ({allActiveStays.length})
          </button>
          {availableFloors.map((fl) => (
            <button
              key={fl}
              type="button"
              onClick={() => setFloorFilter(fl === floorFilter ? null : fl)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                floorFilter === fl
                  ? 'bg-obsidian-900 text-champagne-200'
                  : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
              }`}
            >
              Tầng {fl}
            </button>
          ))}

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-ivory-200 bg-ivory-50 text-xs font-semibold text-obsidian-800 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={onlyWithBalance}
              onChange={(e) => setOnlyWithBalance(e.target.checked)}
              className="w-3.5 h-3.5 accent-obsidian-900"
            />
            Chỉ phòng còn dư nợ
          </label>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <SearchIcon
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm nhanh số phòng, tên khách, SĐT, mã đơn..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
            />
          </div>
          <button
            type="button"
            onClick={() => activeQuery.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-50 text-xs font-semibold text-obsidian-900 transition"
          >
            <RefreshIcon size={13} className={activeQuery.isFetching ? 'animate-spin' : ''} />
            Làm mới
          </button>
        </div>
      </div>

      {/* Active Rooms List */}
      {activeQuery.isLoading ? (
        <div className="bg-white rounded-2xl border border-ivory-200 p-12 text-center text-xs text-slate-500">
          Đang tải danh sách phòng đang hoạt động...
        </div>
      ) : activeQuery.isError ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
          <AlertCircleIcon size={24} className="mx-auto text-rose-600" />
          <p className="text-sm font-bold text-obsidian-900">
            Không thể tải danh sách phòng đang hoạt động
          </p>
          <p className="text-xs text-rose-700">{(activeQuery.error as Error).message}</p>
        </div>
      ) : displayedStays.length === 0 ? (
        <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <BedIcon size={24} />
          </div>
          <h3 className="text-base font-bold text-obsidian-900">
            {allActiveStays.length === 0
              ? 'Hiện chưa có phòng nào đang lưu trú'
              : 'Không có phòng khớp với bộ lọc hiện tại'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {allActiveStays.length === 0
              ? 'Khi lễ tân làm thủ tục Check-in cho khách, phòng và số dư Folio sẽ xuất hiện ngay tại đây để thanh toán nhanh.'
              : 'Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa tìm kiếm.'}
          </p>
          {allActiveStays.length === 0 && (
            <button
              type="button"
              onClick={() => dispatch(setActiveSection('rack'))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 text-white text-xs font-semibold hover:bg-obsidian-800 transition"
            >
              Về Sơ đồ phòng (Rack)
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {displayedStays.map((b) => {
            const paid = b.paidAmount ?? 0;
            const balance = b.balanceDue ?? Math.max(0, b.totalAmount - paid);
            const dueTag = getStayDueTag(b.checkOutDate);

            return (
              <article
                key={b.id}
                className="bg-white rounded-2xl border border-ivory-200 shadow-soft hover:border-champagne-400/70 transition p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-obsidian-950 text-champagne-300 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9px] uppercase tracking-wider text-slate-400">
                          Tầng {b.floor}
                        </span>
                        <span className="font-mono text-base font-extrabold leading-tight">
                          {b.roomNumber}
                        </span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-obsidian-900">
                            {b.roomTypeName}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 text-[10px] font-bold">
                            Đang lưu trú
                          </span>
                          {dueTag && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${dueTag.cls}`}
                            >
                              <ClockIcon size={10} />
                              {dueTag.label}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {b.bookingCode} · {formatDateVi(b.checkInDate)} →{' '}
                          {formatDateVi(b.checkOutDate)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                        Còn phải thu
                      </div>
                      <div
                        className={`font-mono text-lg font-extrabold tabular-nums ${
                          balance > 0 ? 'text-amber-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatVnd(balance)}
                      </div>
                    </div>
                  </div>

                  {/* Guest & Folio Financial Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-ivory-50/90 border border-ivory-200 p-3.5 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-obsidian-900 font-bold">
                        <UsersIcon size={13} className="text-slate-400" />
                        <span>{b.guestName}</span>
                        {b.guestIsVip && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-champagne-100 text-amber-800 border border-champagne-300 text-[10px] font-bold">
                            <StarIcon size={9} className="text-amber-600" />
                            VIP
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-slate-600">{b.guestPhone}</div>
                      <div className="text-[11px] text-slate-500">
                        {b.adults ?? 1} người lớn
                        {(b.children ?? 0) > 0 ? `, ${b.children} trẻ em` : ''}
                      </div>
                    </div>

                    <div className="space-y-1 sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-ivory-200">
                      <div className="flex sm:justify-end items-center justify-between gap-2 text-slate-600">
                        <span>Tổng hóa đơn:</span>
                        <span className="font-mono font-bold text-obsidian-900 tabular-nums">
                          {formatVnd(b.totalAmount)}
                        </span>
                      </div>
                      <div className="flex sm:justify-end items-center justify-between gap-2 text-slate-600">
                        <span>POS nhà hàng:</span>
                        <span className="font-mono font-semibold text-sky-700 tabular-nums">
                          +{formatVnd(b.posCharges ?? 0)}
                        </span>
                      </div>
                      <div className="flex sm:justify-end items-center justify-between gap-2 text-emerald-700">
                        <span>Đã cọc / thu:</span>
                        <span className="font-mono font-bold tabular-nums">
                          {formatVnd(paid)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* One-Click Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-ivory-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFolioBookingId(b.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ivory-300 bg-white hover:border-obsidian-900 text-obsidian-900 text-xs font-semibold transition"
                    >
                      <ReceiptIcon size={13} />
                      Folio &amp; Thu cọc
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setStayOpTarget({
                          bookingId: b.id,
                          bookingCode: b.bookingCode,
                          roomId: b.roomId,
                          roomNumber: b.roomNumber,
                          guestName: b.guestName,
                          status: b.status,
                          checkInDate: b.checkInDate,
                          checkOutDate: b.checkOutDate,
                          pricePerNight: b.pricePerNight,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ivory-300 bg-white hover:border-obsidian-900 text-obsidian-900 text-xs font-semibold transition"
                    >
                      <SlidersIcon size={13} />
                      Đổi / Gia hạn
                    </button>

                    <button
                      type="button"
                      onClick={() => dispatch(setActiveSection('pos'))}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ivory-300 bg-white hover:border-champagne-500 text-slate-700 hover:text-obsidian-900 text-xs font-semibold transition"
                    >
                      <CoffeeIcon size={13} />
                      Gọi món POS
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickCheckout(b)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-champagne-200 text-xs font-bold shadow-sm transition"
                  >
                    <LogOutIcon size={14} />
                    {balance > 0
                      ? `Thanh toán ${formatVndCompact(balance)} & Trả phòng`
                      : 'Trả phòng ngay'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Folio & Payments Modal */}
      <BookingFolioModal
        bookingId={folioBookingId}
        onClose={() => setFolioBookingId(null)}
      />

      {/* Stay Operations Modal (Change Room / Extend Stay / Early Check-Out) */}
      <StayOperationsModal
        target={stayOpTarget}
        allRooms={allRooms}
        onClose={() => setStayOpTarget(null)}
      />
    </div>
  );
};
