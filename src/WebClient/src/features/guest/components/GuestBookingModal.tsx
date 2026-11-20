import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeGuestBookingModal,
  openMyBookingsDrawer,
} from '../../../store/guestSlice';
import {
  GuestBookingFormValues,
  guestBookingSchema,
} from '../schemas/guestBookingSchema';
import { useCreateGuestBookingMutation } from '../api/guestQueries';
import {
  getRoomVisualProfile,
  GuestBookingReceipt,
} from '../types/guest.types';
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
} from '../../../components/Icons';

export const GuestBookingModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.guest.selectedBookingRoom);
  const bookingMutation = useCreateGuestBookingMutation();
  const [confirmedReceipt, setConfirmedReceipt] = useState<GuestBookingReceipt | null>(
    null
  );

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  // Đọc sẵn ngày nhận/trả phòng và số khách mà khách vừa chọn trên thanh tìm kiếm URL (nuqs)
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
      guestName: '',
      guestPhone: '',
      guestEmail: '',
      checkInDate: urlCheckIn || toDateInputValue(today),
      checkOutDate: urlCheckOut || toDateInputValue(tomorrow),
      guests: urlGuests || 2,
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
        guestName: '',
        guestPhone: '',
        guestEmail: '',
        checkInDate: defaultIn,
        checkOutDate: defaultOut,
        guests: Math.min(urlGuests || 2, room.maxOccupancy),
        specialRequests: '',
      });
      setConfirmedReceipt(null);
      bookingMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (!room) return null;

  const visual = getRoomVisualProfile(room.roomTypeCode, room.roomTypeName);
  const watchIn = watch('checkInDate');
  const watchOut = watch('checkOutDate');
  const nights = calculateNights(watchIn, watchOut);
  const totalAmount = nights * room.basePricePerNight;

  const handleClose = () => {
    setConfirmedReceipt(null);
    dispatch(closeGuestBookingModal());
  };

  const onSubmit = (values: GuestBookingFormValues) => {
    bookingMutation.mutate(
      {
        room,
        guestName: values.guestName.trim(),
        guestPhone: values.guestPhone.trim(),
        guestEmail: values.guestEmail?.trim() || undefined,
        checkInDate: values.checkInDate,
        checkOutDate: values.checkOutDate,
        specialRequests: values.specialRequests?.trim() || undefined,
      },
      {
        onSuccess: (receipt) => {
          setConfirmedReceipt(receipt);
        },
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl border border-ivory-200 shadow-elevated w-full max-w-2xl overflow-hidden animate-scale-in my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {confirmedReceipt ? (
          /* Confirmation Boarding Pass / Voucher */
          <div className="p-7 sm:p-9 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircleIcon size={34} />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                Xác nhận đặt phòng trực tuyến
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-obsidian-900">
                Cảm ơn {confirmedReceipt.guestName}!
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Yêu cầu đặt phòng của bạn tại ASA Grand đã được ghi nhận thành công.
              </p>
            </div>

            <div className="text-left rounded-2xl bg-ivory-50 border border-ivory-200 p-5 space-y-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between pb-3 border-b border-ivory-200">
                <span className="text-slate-500">Mã xác nhận</span>
                <span className="font-mono font-bold text-obsidian-900 text-xs bg-white px-2.5 py-1 rounded-lg border border-ivory-200">
                  {confirmedReceipt.bookingId.slice(0, 18)}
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
              <div className="flex justify-between pt-3 border-t border-ivory-200 items-baseline">
                <span className="font-semibold text-obsidian-900">Tổng chi phí dự kiến</span>
                <span className="font-mono text-lg font-extrabold text-champagne-600 tabular-nums">
                  {formatVnd(confirmedReceipt.totalAmount)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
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
            <div className="relative h-36 sm:h-40 bg-obsidian-950 overflow-hidden">
              <img
                src={visual.image}
                alt={room.roomTypeName}
                className="w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/50 to-transparent" />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Đóng"
                className="absolute top-4 right-4 p-2 rounded-xl bg-obsidian-950/60 text-white/80 hover:text-white hover:bg-obsidian-950 transition"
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
                  <div className="text-[11px] text-slate-300">/ đêm · Tối đa {room.maxOccupancy} khách</div>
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

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Số khách
                  </label>
                  <select
                    {...register('guests')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-ivory-300 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none transition"
                  >
                    {Array.from({ length: Math.max(1, room.maxOccupancy) }).map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} khách
                      </option>
                    ))}
                  </select>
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

              {/* Price Summary Bar */}
              <div className="rounded-2xl bg-obsidian-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-300">
                    Tổng tiền phòng cho <strong className="text-white">{nights} đêm</strong>
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {formatVnd(room.basePricePerNight)} × {nights} đêm · Đã gồm bữa sáng Buffet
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
  );
};
