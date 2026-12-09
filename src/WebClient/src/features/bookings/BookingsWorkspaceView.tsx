import React, { useState } from 'react';
import {
  useBookingsQuery,
  useCancelBookingMutation,
  useCheckInBookingMutation,
  useConfirmBookingMutation,
  useExtendBookingHoldMutation,
} from './api/bookingQueries';
import { BookingStatus, BookingSummaryItem } from './types/booking.types';
import { BookingFolioModal } from './components/BookingFolioModal';
import {
  StayOperationsModal,
  StayOperationTarget,
} from './components/StayOperationsModal';
import { RoomRackItem } from '../rooms/types/room.types';
import { checkInIdentitySchema } from '../rooms/schemas/roomSchemas';
import { formatDateVi, formatVnd } from '../../utils/format';
import { ModalPortal } from '../../components/ModalPortal';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  LogInIcon,
  ReceiptIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  SpinnerIcon,
  StarIcon,
} from '../../components/Icons';

const STATUS_TABS: Array<{ label: string; value: number | null }> = [
  { label: 'Tất cả', value: null },
  { label: 'Chờ duyệt', value: BookingStatus.Pending },
  { label: 'Chờ nhận phòng', value: BookingStatus.Confirmed },
  { label: 'Đang lưu trú', value: BookingStatus.CheckedIn },
  { label: 'Đã trả phòng', value: BookingStatus.CheckedOut },
  { label: 'Đã hủy', value: BookingStatus.Cancelled },
  { label: 'Không đến (No-show)', value: BookingStatus.NoShow },
];

const STATUS_BADGE: Record<BookingStatus, { label: string; cls: string }> = {
  [BookingStatus.Pending]: {
    label: 'Chờ duyệt',
    cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  },
  [BookingStatus.Confirmed]: {
    label: 'Chờ nhận phòng',
    cls: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
  [BookingStatus.CheckedIn]: {
    label: 'Đang lưu trú',
    cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  [BookingStatus.CheckedOut]: {
    label: 'Đã trả phòng',
    cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
  [BookingStatus.Cancelled]: {
    label: 'Đã hủy',
    cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  [BookingStatus.NoShow]: {
    label: 'Không đến',
    cls: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200',
  },
};

const formatDateTimeVn = (iso?: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

interface BookingsWorkspaceViewProps {
  allRooms?: RoomRackItem[];
}

export const BookingsWorkspaceView: React.FC<BookingsWorkspaceViewProps> = ({
  allRooms = [],
}) => {
  const [statusFilter, setStatusFilter] = useState<number | null>(BookingStatus.Confirmed);
  const [keyword, setKeyword] = useState('');

  // Extend hold modal state
  const [holdTarget, setHoldTarget] = useState<BookingSummaryItem | null>(null);
  const [holdMinutes, setHoldMinutes] = useState<number>(60);
  const [holdNote, setHoldNote] = useState<string>('');

  // Check-in with Identity Verification modal state
  const [checkInTarget, setCheckInTarget] = useState<BookingSummaryItem | null>(null);
  const [identityType, setIdentityType] = useState<number>(1);
  const [identityNumber, setIdentityNumber] = useState<string>('');
  const [nationality, setNationality] = useState<string>('VN');
  const [checkInError, setCheckInError] = useState<string | null>(null);

  // Folio & Payments modal state
  const [folioBookingId, setFolioBookingId] = useState<string | null>(null);
  const [stayOpTarget, setStayOpTarget] = useState<StayOperationTarget | null>(null);

  const bookingsQuery = useBookingsQuery(statusFilter, keyword);
  const pendingBookingsQuery = useBookingsQuery(BookingStatus.Pending, '');
  const pendingCount = pendingBookingsQuery.data?.length ?? 0;
  const confirmMutation = useConfirmBookingMutation();
  const checkInMutation = useCheckInBookingMutation();
  const cancelMutation = useCancelBookingMutation();
  const extendHoldMutation = useExtendBookingHoldMutation();

  const items = bookingsQuery.data ?? [];

  const openExtendModal = (booking: BookingSummaryItem) => {
    const remaining = Math.max(0, 60 - booking.holdExtensionMinutes);
    setHoldTarget(booking);
    setHoldMinutes(Math.min(60, remaining));
    setHoldNote(booking.holdNote ?? '');
  };

  const openCheckInIdentityModal = (booking: BookingSummaryItem) => {
    setCheckInTarget(booking);
    setIdentityType(booking.guestIdentityType ?? 1);
    setIdentityNumber(booking.guestIdentityNumber ?? '');
    setNationality(booking.guestNationality || 'VN');
    setCheckInError(null);
  };

  const handleConfirmExtendHold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holdTarget || holdMinutes <= 0) return;

    extendHoldMutation.mutate(
      {
        bookingId: holdTarget.id,
        bookingCode: holdTarget.bookingCode,
        minutes: holdMinutes,
        note: holdNote.trim() || undefined,
      },
      {
        onSuccess: () => setHoldTarget(null),
      }
    );
  };

  const handleConfirmCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    setCheckInError(null);

    try {
      const validated = await checkInIdentitySchema.validate({
        identityType,
        identityNumber,
        nationality,
      });

      checkInMutation.mutate(
        {
          bookingId: checkInTarget.id,
          bookingCode: checkInTarget.bookingCode,
          identityType: validated.identityType,
          identityNumber: validated.identityNumber,
          nationality: validated.nationality,
        },
        {
          onSuccess: () => setCheckInTarget(null),
        }
      );
    } catch (err) {
      setCheckInError((err as Error).message);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                statusFilter === tab.value
                  ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.value === BookingStatus.Pending && pendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white leading-none">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <SearchIcon
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm mã BK, tên khách, SĐT, phòng..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
            />
          </div>
          <button
            type="button"
            onClick={() => bookingsQuery.refetch()}
            className="p-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-100 text-slate-600 transition"
            title="Làm mới"
          >
            <RefreshIcon size={15} className={bookingsQuery.isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Pending Online Bookings Realtime Banner */}
      {statusFilter !== BookingStatus.Pending && pendingCount > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-950">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span>
              Có <strong>{pendingCount} đơn đặt phòng trực tuyến</strong> đang chờ lễ tân duyệt hoặc đối soát cọc VietQR.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter(BookingStatus.Pending)}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
          >
            Xem tab Chờ duyệt →
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        {bookingsQuery.isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Đang tải danh sách đặt phòng...
          </div>
        ) : bookingsQuery.isError ? (
          <div className="p-8 text-center text-xs text-rose-600 flex items-center justify-center gap-2">
            <AlertCircleIcon size={16} />
            {(bookingsQuery.error as Error).message}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CalendarIcon size={24} className="mx-auto text-slate-300" />
            <p className="text-sm font-bold text-obsidian-900">Không có đơn đặt phòng nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5 font-semibold">Mã đơn</th>
                  <th className="py-3.5 px-4 font-semibold">Phòng</th>
                  <th className="py-3.5 px-4 font-semibold">Khách hàng</th>
                  <th className="py-3.5 px-4 font-semibold">Lịch lưu trú</th>
                  <th className="py-3.5 px-4 font-semibold">Hạn giữ phòng</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng thái</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Tổng tiền</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {items.map((b) => {
                  const badge = STATUS_BADGE[b.status] ?? STATUS_BADGE[BookingStatus.Pending];
                  const canExtend =
                    b.status === BookingStatus.Confirmed && b.holdExtensionMinutes < 60;

                  return (
                    <tr key={b.id} className="hover:bg-ivory-50/70 transition">
                      <td className="py-3.5 px-5 font-mono font-bold text-obsidian-900 whitespace-nowrap">
                        {b.bookingCode}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-obsidian-900">P.{b.roomNumber}</div>
                        <div className="text-[11px] text-slate-500">{b.roomTypeName}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-semibold text-obsidian-900">
                          <span>{b.guestName}</span>
                          {b.guestIsVip && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-champagne-100 text-champagne-700 text-[10px] font-bold">
                              <StarIcon size={9} />
                              VIP
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {b.guestPhone}
                          {b.guestIdentityNumber ? ` · ${b.guestIdentityNumber}` : ''}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {b.adults ?? 1} NL
                          {(b.children ?? 0) > 0 ? `, ${b.children} TE` : ''}
                          {b.specialRequests ? ` · "${b.specialRequests}"` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap text-slate-700">
                        {formatDateVi(b.checkInDate)} → {formatDateVi(b.checkOutDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {b.status === BookingStatus.Confirmed || b.status === BookingStatus.Pending ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-mono font-semibold text-obsidian-900 tabular-nums">
                              <ClockIcon size={12} className="text-amber-600" />
                              {formatDateTimeVn(b.checkInDeadlineUtc)}
                            </div>
                            {b.holdExtensionMinutes > 0 && (
                              <div className="text-[10px] font-semibold text-amber-700">
                                Đã giữ thêm +{b.holdExtensionMinutes}p
                                {b.holdNote ? ` · ${b.holdNote}` : ''}
                              </div>
                            )}
                          </div>
                        ) : b.holdNote ? (
                          <span className="text-[11px] text-rose-600 font-medium">
                            {b.holdNote}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-obsidian-900 tabular-nums whitespace-nowrap">
                        {formatVnd(b.totalAmount)}
                        {b.posCharges > 0 && (
                          <div className="text-[10px] font-normal text-amber-700">
                            (POS: {formatVnd(b.posCharges)})
                          </div>
                        )}
                        {(b.paidAmount ?? 0) > 0 && (
                          <div className="text-[10px] font-semibold text-emerald-700">
                            Đã trả: {formatVnd(b.paidAmount ?? 0)}
                          </div>
                        )}
                        {(b.pendingDepositAmount ?? 0) > 0 && (
                          <div className="text-[10px] font-semibold text-amber-700">
                            Chờ đối soát: {formatVnd(b.pendingDepositAmount ?? 0)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setFolioBookingId(b.id)}
                            title="Mở Sổ cái hóa đơn (Folio) & Đối soát đặt cọc / thanh toán"
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold transition ${
                              (b.pendingDepositAmount ?? 0) > 0
                                ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                : 'border-ivory-300 bg-white hover:bg-obsidian-900 hover:text-white text-obsidian-900'
                            }`}
                          >
                            <ReceiptIcon size={12} />
                            {(b.pendingDepositAmount ?? 0) > 0 ? 'Đối soát cọc' : 'Folio'}
                          </button>
                          {b.status === BookingStatus.Pending && (
                            <>
                              <button
                                type="button"
                                disabled={confirmMutation.isPending}
                                onClick={() =>
                                  confirmMutation.mutate({
                                    bookingId: b.id,
                                    bookingCode: b.bookingCode,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition disabled:opacity-60"
                              >
                                <CheckIcon size={12} />
                                Duyệt đơn
                              </button>
                              <button
                                type="button"
                                disabled={cancelMutation.isPending}
                                onClick={() => {
                                  if (window.confirm(`Xác nhận hủy đơn ${b.bookingCode}?`)) {
                                    cancelMutation.mutate({
                                      bookingId: b.id,
                                      bookingCode: b.bookingCode,
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold transition disabled:opacity-60"
                              >
                                <CloseIcon size={12} />
                                Hủy
                              </button>
                            </>
                          )}
                          {(b.status === BookingStatus.Confirmed ||
                            b.status === BookingStatus.CheckedIn) && (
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
                              title="Đổi phòng, gia hạn lưu trú hoặc trả phòng sớm"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-champagne-400/60 bg-champagne-100/50 hover:bg-champagne-200/70 text-obsidian-900 font-semibold transition"
                            >
                              <SlidersIcon size={12} />
                              Điều chỉnh
                            </button>
                          )}
                          {b.status === BookingStatus.Confirmed && (
                            <>
                              {canExtend ? (
                                <button
                                  type="button"
                                  onClick={() => openExtendModal(b)}
                                  title="Khách báo đến trễ — gia hạn giữ phòng tối đa 1 tiếng"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold transition"
                                >
                                  <ClockIcon size={12} />
                                  Giữ +1h
                                </button>
                              ) : (
                                <span className="text-[10px] font-semibold text-amber-700 px-2 py-1 rounded bg-amber-50">
                                  Tối đa +60p
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={checkInMutation.isPending}
                                onClick={() => openCheckInIdentityModal(b)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition disabled:opacity-60"
                              >
                                <LogInIcon size={12} />
                                Check-in
                              </button>
                              <button
                                type="button"
                                disabled={cancelMutation.isPending}
                                onClick={() => {
                                  if (window.confirm(`Xác nhận hủy đơn ${b.bookingCode}?`)) {
                                    cancelMutation.mutate({
                                      bookingId: b.id,
                                      bookingCode: b.bookingCode,
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold transition disabled:opacity-60"
                              >
                                <CloseIcon size={12} />
                                Hủy
                              </button>
                            </>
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
      </div>

      {/* Check-In Identity Verification Modal (CCCD / Passport) */}
      {checkInTarget && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCheckInTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldIcon size={18} className="text-emerald-300" />
                <div>
                  <h3 className="text-sm font-bold">
                    Nhận phòng &amp; Khai báo lưu trú — {checkInTarget.bookingCode}
                  </h3>
                  <p className="text-[11px] text-emerald-200/80">
                    P.{checkInTarget.roomNumber} · {checkInTarget.guestName} ({checkInTarget.guestPhone})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckInTarget(null)}
                className="p-1.5 rounded-lg text-emerald-200/70 hover:text-white hover:bg-white/10"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckIn} className="p-6 space-y-4">
              {(checkInError || checkInMutation.isError) && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircleIcon size={15} className="shrink-0 mt-0.5" />
                  <span>{checkInError || checkInMutation.error?.message}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Loại giấy tờ tùy thân
                  </label>
                  <select
                    value={identityType}
                    onChange={(e) => setIdentityType(Number(e.target.value))}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2 text-xs outline-none focus:bg-white focus:border-emerald-700"
                  >
                    <option value={1}>CCCD / CMND</option>
                    <option value={2}>Hộ chiếu (Passport)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Quốc tịch
                  </label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="VN"
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2 text-xs font-mono uppercase outline-none focus:bg-white focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Số CCCD / Hộ chiếu *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={identityNumber}
                  onChange={(e) => setIdentityNumber(e.target.value)}
                  placeholder="Nhập số CCCD hoặc Passport..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm font-mono uppercase outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={() => setCheckInTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={checkInMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {checkInMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <LogInIcon size={14} />
                  )}
                  Xác nhận Check-in
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Extend Hold Modal (Max 60 minutes) */}
      {holdTarget && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHoldTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-amber-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ClockIcon size={17} className="text-amber-300" />
                <div>
                  <h3 className="text-sm font-bold">
                    Gia hạn giữ phòng — {holdTarget.bookingCode}
                  </h3>
                  <p className="text-[11px] text-amber-200/80">
                    P.{holdTarget.roomNumber} · {holdTarget.guestName} (tối đa +60 phút)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHoldTarget(null)}
                className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-white/10"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmExtendHold} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Hạn hiện tại: <strong>{formatDateTimeVn(holdTarget.checkInDeadlineUtc)}</strong> ·
                Còn có thể gia hạn tối đa{' '}
                <strong>{60 - holdTarget.holdExtensionMinutes} phút</strong>.
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Số phút giữ thêm
                </label>
                <div className="flex gap-2">
                  {[30, 60].map((m) => {
                    const remaining = 60 - holdTarget.holdExtensionMinutes;
                    if (m > remaining) return null;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setHoldMinutes(m)}
                        className={`flex-1 py-2 rounded-xl border text-xs font-bold transition ${
                          holdMinutes === m
                            ? 'border-amber-600 bg-amber-500 text-white'
                            : 'border-ivory-300 bg-ivory-50 text-obsidian-900 hover:bg-ivory-100'
                        }`}
                      >
                        +{m} phút
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Ghi chú lý do khách báo (tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="VD: Khách báo kẹt xe / chuyến bay trễ..."
                  value={holdNote}
                  onChange={(e) => setHoldNote(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-amber-600 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={() => setHoldTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={extendHoldMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {extendHoldMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <CheckIcon size={14} />
                  )}
                  Xác nhận giữ phòng
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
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
