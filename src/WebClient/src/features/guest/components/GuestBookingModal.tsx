import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeGuestBookingModal,
  openMyBookingsDrawer,
} from '../../../store/guestSlice';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  GuestBookingFormValues,
  guestBookingSchema,
} from '../schemas/guestBookingSchema';
import { useCreateGuestBookingMutation, useStayPriceQuoteQuery } from '../api/guestQueries';
import {
  getRoomVisualProfile,
  GuestBookingReceipt,
} from '../types/guest.types';
import { VietQrDepositPanel } from './VietQrDepositPanel';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
  toDateInputValue,
} from '../../../utils/format';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  CloseIcon,
  PhoneIcon,
  SpinnerIcon,
  StarIcon,
} from '../../../components/Icons';

export const GuestBookingModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.guest.selectedBookingRoom);
  const guestAccount = useAppSelector((state) => state.guest.guestAccount);
  const bookingMutation = useCreateGuestBookingMutation();
  const [confirmedReceipt, setConfirmedReceipt] = useState<GuestBookingReceipt | null>(
    null
  );
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const [urlCheckIn] = useQueryState('checkIn', parseAsString);
  const [urlCheckOut] = useQueryState('checkOut', parseAsString);
  const [urlGuests] = useQueryState('guests', parseAsInteger);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<GuestBookingFormValues>({
    resolver: yupResolver(guestBookingSchema),
    defaultValues: {
      guestName: guestAccount?.fullName ?? '',
      guestPhone: guestAccount?.phone ?? '',
      guestEmail: guestAccount?.email ?? '',
      checkInDate: urlCheckIn || toDateInputValue(today),
      checkOutDate: urlCheckOut || toDateInputValue(tomorrow),
      guests: urlGuests || 2,
      children: 0,
      specialRequests: '',
    },
  });

  useEffect(() => {
    if (room) {
      const now = new Date();
      const next = new Date(now);
      next.setDate(now.getDate() + 1);
      const defaultIn = urlCheckIn || toDateInputValue(now);
      const defaultOut =
        urlCheckOut && new Date(urlCheckOut) > new Date(defaultIn)
          ? urlCheckOut
          : toDateInputValue(next);

      reset({
        guestName: guestAccount?.fullName ?? '',
        guestPhone: guestAccount?.phone ?? '',
        guestEmail: guestAccount?.email ?? '',
        checkInDate: defaultIn,
        checkOutDate: defaultOut,
        guests: Math.min(urlGuests || 2, room.maxOccupancy),
        children: 0,
        specialRequests: '',
      });
      setConfirmedReceipt(null);
      setPromoInput('');
      setAppliedPromoCode('');
      bookingMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  const watchIn = watch('checkInDate');
  const watchOut = watch('checkOutDate');
  const nights = calculateNights(watchIn, watchOut);
  const quoteQuery = useStayPriceQuoteQuery(
    room?.roomId,
    watchIn,
    watchOut,
    Boolean(guestAccount?.isVip),
    appliedPromoCode,
    Boolean(room) && !room?.isDemoFallback && nights > 0
  );

  if (!room) return null;

  const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName);
  const watchAdults = Number(watch('guests')) || 1;
  const maxChildren = Math.max(0, room.maxOccupancy - watchAdults);
  const quote = quoteQuery.data;

  const rawTotalAmount = quote ? quote.baseRoomTotal : nights * room.basePricePerNight;
  const weekendSurcharge = quote?.weekendSurchargeAmount ?? 0;
  const vipDiscount = quote
    ? quote.vipDiscountAmount
    : guestAccount?.isVip
    ? Math.round(rawTotalAmount * 0.1)
    : 0;
  const promoDiscount = quote?.promoDiscountAmount ?? 0;
  const totalAmount = quote ? quote.finalTotal : rawTotalAmount - vipDiscount;

  const handleClose = () => {
    setConfirmedReceipt(null);
    dispatch(closeGuestBookingModal());
  };

  const onSubmit = (values: GuestBookingFormValues) => {
    const adults = Number(values.guests) || 1;
    const children = Math.min(
      Math.max(0, Number(values.children) || 0),
      Math.max(0, room.maxOccupancy - adults)
    );
    bookingMutation.mutate(
      {
        room,
        guestName: values.guestName.trim(),
        guestPhone: values.guestPhone.trim(),
        guestEmail: values.guestEmail?.trim() || undefined,
        checkInDate: values.checkInDate,
        checkOutDate: values.checkOutDate,
        adults,
        children,
        specialRequests: values.specialRequests?.trim() || undefined,
        promoCode: promoDiscount > 0 ? appliedPromoCode : undefined,
      },
      {
        onSuccess: (receipt) => {
          setConfirmedReceipt(receipt);
        },
      }
    );
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[80] bg-forest-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        onClick={handleClose}
      >
        <div
          className="bg-white rounded-3xl border border-ivory-200 shadow-elevated w-full max-w-2xl overflow-hidden animate-scale-in my-auto max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {confirmedReceipt ? (
            /* Confirmation Boarding Pass / Voucher + Direct VietQR Deposit */
            <div className="p-6 sm:p-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircleIcon size={30} />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                  Xác nhận đặt phòng trực tuyến
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-obsidian-900">
                  Cảm ơn {confirmedReceipt.guestName}!
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  Đơn đặt phòng của bạn đã được ghi nhận. Bạn có thể chuyển khoản đặt cọc ngay bên dưới hoặc thanh toán tại quầy khi nhận phòng.
                </p>
              </div>

              <div className="text-left rounded-2xl bg-ivory-50 border border-ivory-200 p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between pb-2.5 border-b border-ivory-200">
                  <span className="text-slate-500">Mã đặt phòng</span>
                  <span className="font-mono font-bold text-obsidian-900 text-xs bg-white px-2.5 py-1 rounded-lg border border-ivory-200">
                    {confirmedReceipt.bookingCode || confirmedReceipt.bookingId.slice(0, 18)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phòng đã chọn</span>
                  <span className="font-bold text-obsidian-900">
                    P.{confirmedReceipt.roomNumber} · {confirmedReceipt.roomTypeName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Nhận — Trả phòng</span>
                  <span className="font-semibold text-obsidian-900 tabular-nums">
                    {formatDateVi(confirmedReceipt.checkInDate)} →{' '}
                    {formatDateVi(confirmedReceipt.checkOutDate)} ({confirmedReceipt.nights} đêm)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Liên hệ</span>
                  <span className="font-mono font-semibold text-obsidian-900">
                    {confirmedReceipt.guestPhone}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-ivory-200 items-baseline">
                  <span className="font-semibold text-obsidian-900">Tổng chi phí dự kiến</span>
                  <span className="font-mono text-lg font-extrabold text-champagne-600 tabular-nums">
                    {formatVnd(confirmedReceipt.totalAmount)}
                  </span>
                </div>
              </div>

              {/* VietQR Online Deposit Panel */}
              <VietQrDepositPanel
                bookingCode={confirmedReceipt.bookingCode || confirmedReceipt.bookingId}
                guestPhone={confirmedReceipt.guestPhone}
                totalAmount={confirmedReceipt.totalAmount}
                paidAmount={confirmedReceipt.paidAmount ?? 0}
                pendingDepositAmount={confirmedReceipt.pendingDepositAmount ?? 0}
                balanceDue={confirmedReceipt.balanceDue ?? confirmedReceipt.totalAmount}
                syncedToServer={confirmedReceipt.syncedToServer}
                onDeposited={(updated) => {
                  setConfirmedReceipt((prev) =>
                    prev
                      ? {
                          ...prev,
                          paidAmount: updated.paidAmount,
                          pendingDepositAmount: updated.pendingDepositAmount ?? 0,
                          balanceDue: updated.balanceDue,
                        }
                      : null
                  );
                }}
              />

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    dispatch(openMyBookingsDrawer());
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-100 text-obsidian-900 text-sm font-semibold transition"
                >
                  Xem đơn của tôi
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-sm font-semibold transition"
                >
                  Tiếp tục khám phá
                </button>
              </div>
            </div>
          ) : (
            /* Reservation Form */
            <>
              {/* Top Room Banner */}
              <div className="relative h-36 sm:h-40 bg-forest-950 overflow-hidden">
                <img
                  src={visual.image}
                  alt={room.roomTypeName}
                  className="w-full h-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/55 to-transparent" />
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Đóng"
                  className="absolute top-4 right-4 p-2 rounded-xl bg-forest-950/65 text-white/80 hover:text-white hover:bg-forest-950 transition"
                >
                  <CloseIcon size={18} />
                </button>
                <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-2 text-white">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-champagne-300 font-bold">
                      Đặt phòng trực tuyến · P.{room.roomNumber} · Tầng {room.floor}
                    </span>
                    <h2 className="font-display text-2xl font-bold leading-tight">
                      {room.roomTypeName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-extrabold text-champagne-300 tabular-nums">
                      {formatVnd(room.basePricePerNight)}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      / đêm · Tối đa {room.maxOccupancy} khách
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-7 space-y-4">
                {bookingMutation.isError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                    <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
                    <span>{(bookingMutation.error as Error).message}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Họ và tên khách *
                    </label>
                    <input
                      type="text"
                      autoFocus
                      placeholder="VD: Phạm Minh Khang"
                      {...register('guestName')}
                      className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                    />
                    {errors.guestName && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestName.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Số điện thoại *
                    </label>
                    <div className="relative">
                      <PhoneIcon
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="tel"
                        placeholder="VD: 0912345678"
                        {...register('guestPhone')}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-ivory-300 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
                      />
                    </div>
                    {errors.guestPhone && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestPhone.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Ngày nhận phòng *
                    </label>
                    <div className="relative">
                      <CalendarIcon
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="date"
                        {...register('checkInDate')}
                        className="w-full pl-9 pr-2.5 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                      />
                    </div>
                    {errors.checkInDate && (
                      <p className="text-xs text-rose-600 mt-1">{errors.checkInDate.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Ngày trả phòng *
                    </label>
                    <div className="relative">
                      <CalendarIcon
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="date"
                        {...register('checkOutDate')}
                        className="w-full pl-9 pr-2.5 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                      />
                    </div>
                    {errors.checkOutDate && (
                      <p className="text-xs text-rose-600 mt-1">{errors.checkOutDate.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                        Người lớn
                      </label>
                      <select
                        {...register('guests')}
                        className="w-full px-3 py-2.5 rounded-xl border border-ivory-300 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                      >
                        {Array.from({ length: Math.max(1, room.maxOccupancy) }).map((_, i) => (
                          <option key={i + 1} value={i + 1}>
                            {i + 1} người lớn
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                        Trẻ em
                      </label>
                      <select
                        {...register('children')}
                        className="w-full px-3 py-2.5 rounded-xl border border-ivory-300 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                      >
                        {Array.from({ length: maxChildren + 1 }).map((_, i) => (
                          <option key={i} value={i}>
                            {i} trẻ em
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Email nhận xác nhận (tùy chọn)
                    </label>
                    <input
                      type="email"
                      placeholder="ban@email.com"
                      {...register('guestEmail')}
                      className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                    />
                    {errors.guestEmail && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestEmail.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Yêu cầu đặc biệt (tùy chọn)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Nhận phòng sớm, đón sân bay..."
                      {...register('specialRequests')}
                      className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                    />
                  </div>
                </div>

                {/* Promo Code Input */}
                {!room.isDemoFallback && (
                  <div className="rounded-2xl bg-ivory-50 border border-ivory-200 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Nhập mã giảm giá (VD: ASA10, WELCOME200K)"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-ivory-300 bg-white text-xs font-mono uppercase outline-none focus:border-obsidian-900"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedPromoCode(promoInput.trim().toUpperCase())}
                        className="px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-bold transition"
                      >
                        Áp dụng
                      </button>
                      {appliedPromoCode && (
                        <button
                          type="button"
                          onClick={() => {
                            setPromoInput('');
                            setAppliedPromoCode('');
                          }}
                          className="px-3 py-2 rounded-xl bg-white border border-ivory-300 text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                        >
                          Bỏ mã
                        </button>
                      )}
                    </div>
                    {quote?.promoMessage && (
                      <p
                        className={`text-[11px] font-semibold ${
                          promoDiscount > 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {quote.promoMessage}
                        {promoDiscount > 0 ? ` (-${formatVnd(promoDiscount)})` : ''}
                      </p>
                    )}
                  </div>
                )}

                {/* Weekend Surcharge / VIP / Price Summary Bar */}
                {weekendSurcharge > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 flex items-center justify-between gap-2 text-xs text-amber-900">
                    <span className="font-semibold">
                      Phụ thu cuối tuần ({quote?.weekendNights} đêm T6/T7 +{quote?.weekendSurchargePercent}%)
                    </span>
                    <span className="font-mono font-bold shrink-0">
                      +{formatVnd(weekendSurcharge)}
                    </span>
                  </div>
                )}

                {guestAccount?.isVip && (
                  <div className="rounded-xl bg-champagne-100/70 border border-champagne-400/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-obsidian-900">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <StarIcon size={14} className="text-champagne-600 shrink-0" />
                      Đặc quyền Thành viên VIP: Tự động giảm 10% tiền phòng &amp; giữ phòng 6 giờ
                    </span>
                    <span className="font-mono font-bold text-emerald-700 shrink-0">
                      -{formatVnd(vipDiscount)}
                    </span>
                  </div>
                )}

                <div className="rounded-2xl bg-obsidian-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-300">
                      Tổng tiền phòng cho <strong className="text-white">{nights} đêm</strong>
                      {vipDiscount > 0 ? ' · VIP -10%' : ''}
                      {promoDiscount > 0 ? ` · Mã ${appliedPromoCode}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      {vipDiscount > 0 || promoDiscount > 0 || weekendSurcharge > 0 ? (
                        <>
                          Giá phòng gốc {formatVnd(rawTotalAmount)}
                          {weekendSurcharge > 0 ? ` + ${formatVnd(weekendSurcharge)} cuối tuần` : ''}
                          {promoDiscount > 0 ? ` - ${formatVnd(promoDiscount)} voucher` : ''}
                        </>
                      ) : (
                        <>
                          {formatVnd(room.basePricePerNight)} × {nights} đêm · Có hỗ trợ đặt cọc VietQR sau khi xác nhận
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold font-mono text-champagne-400 tabular-nums">
                    {formatVnd(totalAmount)}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-ivory-200">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={bookingMutation.isPending}
                    className="px-6 py-2.5 rounded-xl text-sm font-bold bg-champagne-500 hover:bg-champagne-400 text-obsidian-950 shadow-gold-glow transition flex items-center gap-2 disabled:opacity-60"
                  >
                    {bookingMutation.isPending && <SpinnerIcon size={15} />}
                    {bookingMutation.isPending ? 'Đang gửi đơn đặt phòng...' : 'Xác nhận đặt phòng'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};
