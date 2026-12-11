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

interface SanctuaryExperienceAddon {
  id: string;
  label: string;
  detail: string;
  price: number;
}

const SANCTUARY_EXPERIENCE_ADDONS: SanctuaryExperienceAddon[] = [
  {
    id: 'limousine',
    label: 'Đưa đón Limousine Sân bay',
    detail: 'Xe riêng 1 chiều từ DAD',
    price: 650000,
  },
  {
    id: 'floating-breakfast',
    label: 'Bữa sáng nổi tại hồ bơi',
    detail: 'Set cao cấp cho 2 khách',
    price: 480000,
  },
  {
    id: 'herbal-spa',
    label: 'Liệu trình ASA Herbal Spa 90′',
    detail: 'Thảo mộc Sơn Trà / khách',
    price: 950000,
  },
  {
    id: 'candle-dinner',
    label: 'Bữa tối ánh nến tại hiên riêng',
    detail: 'Thực đơn 5 món cho 2 khách',
    price: 1450000,
  },
];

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
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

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
      setSelectedAddons([]);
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

  const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName, {
    floor: room.floor,
    roomNumber: room.roomNumber,
  });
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
  const roomNetTotal = quote ? quote.finalTotal : rawTotalAmount - vipDiscount;
  const addonsTotal = selectedAddons.reduce((sum, id) => {
    const found = SANCTUARY_EXPERIENCE_ADDONS.find((a) => a.id === id);
    return sum + (found?.price ?? 0);
  }, 0);
  const totalAmount = roomNetTotal + addonsTotal;

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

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
    const addonLabels = selectedAddons
      .map((id) => SANCTUARY_EXPERIENCE_ADDONS.find((a) => a.id === id)?.label)
      .filter((label): label is string => Boolean(label));
    const userNote = values.specialRequests?.trim();
    const combinedRequests = [
      addonLabels.length > 0 ? `Trải nghiệm đi kèm: ${addonLabels.join(', ')}` : '',
      userNote || '',
    ]
      .filter(Boolean)
      .join(' · ');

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
        specialRequests: combinedRequests || undefined,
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
        className="fixed inset-0 z-[80] bg-[#06120D]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
        onClick={handleClose}
      >
        <div
          className="bg-[#FAF6EE] text-forest-950 rounded-t-2xl sm:rounded-md border-t sm:border border-champagne-500/45 shadow-elevated w-full max-w-2xl overflow-hidden animate-sheet-up sm:animate-scale-in sm:my-auto max-h-[94dvh] sm:max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {confirmedReceipt ? (
            /* Confirmation Voucher + Direct VietQR Deposit */
            <div className="p-6 sm:p-8 text-center space-y-5">
              <div className="w-12 h-12 rounded-sm bg-[#091A13] border border-champagne-400/50 text-champagne-300 flex items-center justify-center mx-auto">
                <CheckCircleIcon size={24} />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-champagne-700">
                  Xác nhận đặt phòng trực tuyến
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-forest-950">
                  Trân trọng cảm ơn {confirmedReceipt.guestName}
                </h2>
                <p className="text-xs sm:text-sm text-forest-900/75 max-w-md mx-auto leading-relaxed">
                  Đơn đặt phòng của quý khách đã được ghi nhận. Quý khách có thể đặt cọc trực tuyến bên dưới hoặc thanh toán tại quầy lễ tân khi nhận phòng.
                </p>
              </div>

              <div className="text-left rounded-md bg-[#F2ECE0] border border-champagne-500/35 p-5 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between pb-3 border-b border-champagne-500/30">
                  <span className="text-forest-900/65">Mã đặt phòng</span>
                  <span className="font-mono font-bold text-forest-950 text-xs bg-white px-2.5 py-1 rounded-sm border border-champagne-500/40">
                    {confirmedReceipt.bookingCode || confirmedReceipt.bookingId.slice(0, 18)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-forest-900/65">Không gian đã chọn</span>
                  <span className="font-semibold text-forest-950">
                    P.{confirmedReceipt.roomNumber} · {confirmedReceipt.roomTypeName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-forest-900/65">Nhận — Trả phòng</span>
                  <span className="font-semibold text-forest-950 tabular-nums">
                    {formatDateVi(confirmedReceipt.checkInDate)} →{' '}
                    {formatDateVi(confirmedReceipt.checkOutDate)} ({confirmedReceipt.nights} đêm)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-forest-900/65">Liên hệ</span>
                  <span className="font-mono font-semibold text-forest-950">
                    {confirmedReceipt.guestPhone}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-champagne-500/30 items-baseline">
                  <span className="font-semibold text-forest-950">Tổng chi phí dự kiến</span>
                  <span className="font-display text-xl font-semibold text-champagne-700 tabular-nums">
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
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-sm border border-champagne-500/50 bg-white hover:border-forest-900 text-forest-950 text-xs font-semibold uppercase tracking-[0.12em] transition"
                >
                  Xem đơn của tôi
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.12em] transition-colors shadow-gold-glow"
                >
                  Tiếp tục khám phá
                </button>
              </div>
            </div>
          ) : (
            /* Reservation Form */
            <>
              {/* Top Room Banner */}
              <div className="relative h-36 sm:h-40 bg-[#091A13] overflow-hidden border-b border-champagne-400/35">
                <img
                  src={visual.image}
                  alt={room.roomTypeName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-65"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#06120D] via-[#06120D]/55 to-transparent" />
                <div className="absolute inset-2.5 border border-champagne-300/25 pointer-events-none" />
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Đóng"
                  className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm bg-[#091A13]/90 border border-champagne-400/45 text-champagne-200 hover:bg-forest-800 transition"
                >
                  <CloseIcon size={18} />
                </button>
                <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-2 text-ivory-50">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.16em] text-champagne-300 font-semibold">
                      Đặt phòng trực tuyến · <span className="font-mono">P.{room.roomNumber}</span> · Tầng {room.floor}
                    </span>
                    <h2 className="font-display text-2xl font-medium leading-tight mt-0.5">
                      {room.roomTypeName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl font-semibold text-champagne-200 tabular-nums leading-none">
                      {formatVnd(room.basePricePerNight)}
                    </div>
                    <div className="text-[11px] text-ivory-200/80 mt-1">
                      / đêm · Tối đa {room.maxOccupancy} khách
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="p-5 sm:p-7 pb-safe space-y-4">
                {bookingMutation.isError && (
                  <div className="p-3.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                    <AlertCircleIcon size={16} className="shrink-0 mt-0.5 text-rose-600" />
                    <span>{(bookingMutation.error as Error).message}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Họ và tên khách *
                    </label>
                    <input
                      type="text"
                      autoFocus
                      placeholder="VD: Phạm Minh Khang"
                      {...register('guestName')}
                      className="w-full min-h-[44px] rounded-sm border border-champagne-500/45 px-3.5 py-2.5 text-base sm:text-sm bg-white text-forest-950 placeholder:text-forest-900/40 focus:border-forest-800 outline-none transition"
                    />
                    {errors.guestName && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestName.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Số điện thoại *
                    </label>
                    <div className="relative">
                      <PhoneIcon
                        size={14}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                      />
                      <input
                        type="tel"
                        placeholder="VD: 0912345678"
                        {...register('guestPhone')}
                        className="w-full min-h-[44px] pl-9 pr-3.5 py-2.5 rounded-sm border border-champagne-500/45 text-base sm:text-sm font-mono bg-white text-forest-950 placeholder:text-forest-900/40 focus:border-forest-800 outline-none transition"
                      />
                    </div>
                    {errors.guestPhone && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestPhone.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Ngày nhận phòng *
                    </label>
                    <div className="relative">
                      <CalendarIcon
                        size={14}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                      />
                      <input
                        type="date"
                        {...register('checkInDate')}
                        className="w-full pl-9 pr-2.5 py-2.5 rounded-sm border border-champagne-500/45 text-sm tabular-nums bg-white text-forest-950 focus:border-forest-800 outline-none transition"
                      />
                    </div>
                    {errors.checkInDate && (
                      <p className="text-xs text-rose-600 mt-1">{errors.checkInDate.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Ngày trả phòng *
                    </label>
                    <div className="relative">
                      <CalendarIcon
                        size={14}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                      />
                      <input
                        type="date"
                        {...register('checkOutDate')}
                        className="w-full pl-9 pr-2.5 py-2.5 rounded-sm border border-champagne-500/45 text-sm tabular-nums bg-white text-forest-950 focus:border-forest-800 outline-none transition"
                      />
                    </div>
                    {errors.checkOutDate && (
                      <p className="text-xs text-rose-600 mt-1">{errors.checkOutDate.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                        Người lớn
                      </label>
                      <select
                        {...register('guests')}
                        className="w-full px-2.5 py-2.5 rounded-sm border border-champagne-500/45 text-sm bg-white text-forest-950 focus:border-forest-800 outline-none transition"
                      >
                        {Array.from({ length: Math.max(1, room.maxOccupancy) }).map((_, i) => (
                          <option key={i + 1} value={i + 1}>
                            {i + 1} lớn
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                        Trẻ em
                      </label>
                      <select
                        {...register('children')}
                        className="w-full px-2.5 py-2.5 rounded-sm border border-champagne-500/45 text-sm bg-white text-forest-950 focus:border-forest-800 outline-none transition"
                      >
                        {Array.from({ length: maxChildren + 1 }).map((_, i) => (
                          <option key={i} value={i}>
                            {i} nhỏ
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Email nhận xác nhận (tùy chọn)
                    </label>
                    <input
                      type="email"
                      placeholder="ban@email.com"
                      {...register('guestEmail')}
                      className="w-full rounded-sm border border-champagne-500/45 px-3.5 py-2.5 text-sm bg-white text-forest-950 placeholder:text-forest-900/40 focus:border-forest-800 outline-none transition"
                    />
                    {errors.guestEmail && (
                      <p className="text-xs text-rose-600 mt-1">{errors.guestEmail.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                      Yêu cầu đặc biệt (tùy chọn)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Nhận phòng sớm, đón sân bay..."
                      {...register('specialRequests')}
                      className="w-full rounded-sm border border-champagne-500/45 px-3.5 py-2.5 text-sm bg-white text-forest-950 placeholder:text-forest-900/40 focus:border-forest-800 outline-none transition"
                    />
                  </div>
                </div>

                {/* Promo Code Input */}
                {!room.isDemoFallback && (
                  <div className="rounded-sm bg-[#F2ECE0] border border-champagne-500/35 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Nhập mã ưu đãi (VD: ASA10, WELCOME200K)"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        className="flex-1 min-w-[180px] px-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white text-forest-950 placeholder:text-forest-900/40 text-xs font-mono uppercase outline-none focus:border-forest-800"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedPromoCode(promoInput.trim().toUpperCase())}
                        className="px-4 py-2 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 text-xs font-semibold uppercase tracking-[0.1em] transition"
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
                          className="px-3 py-2 rounded-sm bg-white border border-champagne-500/40 text-xs font-medium text-forest-900/75 hover:text-forest-950"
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

                {/* Curated Sanctuary Experience Add-Ons */}
                <div className="rounded-sm bg-[#F2ECE0] border border-champagne-500/35 p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-champagne-700">
                      Trải nghiệm đặc quyền đi kèm (tùy chọn)
                    </span>
                    {addonsTotal > 0 && (
                      <span className="font-mono text-xs font-semibold text-forest-950 tabular-nums">
                        +{formatVnd(addonsTotal)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SANCTUARY_EXPERIENCE_ADDONS.map((addon) => {
                      const active = selectedAddons.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleAddon(addon.id)}
                          className={`text-left px-3 py-2.5 rounded-sm border transition flex items-start justify-between gap-2 ${
                            active
                              ? 'bg-[#091A13] border-[#091A13] text-ivory-50'
                              : 'bg-white border-champagne-500/35 text-forest-950 hover:border-forest-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold leading-snug">
                              {addon.label}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                active ? 'text-ivory-200/70' : 'text-forest-900/60'
                              }`}
                            >
                              {addon.detail}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                              active ? 'text-champagne-300' : 'text-champagne-700'
                            }`}
                          >
                            +{Math.round(addon.price / 1000)}k
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Weekend Surcharge / VIP / Price Summary Bar */}
                {weekendSurcharge > 0 && (
                  <div className="rounded-sm bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900">
                    <span className="font-medium">
                      Phụ thu cuối tuần ({quote?.weekendNights} đêm T6/T7 +{quote?.weekendSurchargePercent}%)
                    </span>
                    <span className="font-mono font-bold shrink-0">
                      +{formatVnd(weekendSurcharge)}
                    </span>
                  </div>
                )}

                {guestAccount?.isVip && (
                  <div className="rounded-sm bg-champagne-100/80 border border-champagne-400/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-forest-950">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <StarIcon size={13} className="text-champagne-700 shrink-0" />
                      Đặc quyền Thành viên VIP: Tự động giảm 10% tiền phòng &amp; giữ phòng 6 giờ
                    </span>
                    <span className="font-mono font-bold text-emerald-700 shrink-0">
                      -{formatVnd(vipDiscount)}
                    </span>
                  </div>
                )}

                <div className="rounded-sm bg-[#091A13] border border-champagne-400/40 text-ivory-100 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-ivory-200/85">
                      Tổng chi phí cho <strong className="text-ivory-50">{nights} đêm</strong>
                      {vipDiscount > 0 ? ' · VIP -10%' : ''}
                      {promoDiscount > 0 ? ` · Mã ${appliedPromoCode}` : ''}
                      {selectedAddons.length > 0 ? ` · +${selectedAddons.length} trải nghiệm` : ''}
                    </div>
                    <div className="text-[11px] text-champagne-200/80 tabular-nums mt-1">
                      {vipDiscount > 0 || promoDiscount > 0 || weekendSurcharge > 0 || addonsTotal > 0 ? (
                        <>
                          Phòng {formatVnd(roomNetTotal)}
                          {addonsTotal > 0 ? ` + ${formatVnd(addonsTotal)} trải nghiệm đi kèm` : ''}
                        </>
                      ) : (
                        <>
                          {formatVnd(room.basePricePerNight)} × {nights} đêm · Hỗ trợ đặt cọc VietQR sau khi xác nhận
                        </>
                      )}
                    </div>
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-semibold text-royal-gold tabular-nums leading-none">
                    {formatVnd(totalAmount)}
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-champagne-500/30">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-[44px] px-4 py-2.5 rounded-sm border sm:border-0 border-champagne-500/45 text-xs font-semibold uppercase tracking-[0.12em] text-forest-900/75 hover:text-forest-950 transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={bookingMutation.isPending}
                    className="min-h-[48px] px-6 py-3 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-gold-glow"
                  >
                    {bookingMutation.isPending && <SpinnerIcon size={14} />}
                    {bookingMutation.isPending ? 'Đang gửi yêu cầu...' : 'Xác nhận đặt phòng'}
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
