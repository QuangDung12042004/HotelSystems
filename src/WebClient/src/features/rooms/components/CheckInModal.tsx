import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeCheckInModal } from '../../../store/uiSlice';
import { CheckInFormValues, checkInSchema } from '../schemas/roomSchemas';
import { useCreateBookingCheckInMutation } from '../api/roomQueries';
import {
  calculateNights,
  formatVnd,
  toDateInputValue,
} from '../../../utils/format';
import {
  AlertCircleIcon,
  CalendarIcon,
  CloseIcon,
  LogInIcon,
  PhoneIcon,
  SpinnerIcon,
} from '../../../components/Icons';

export const CheckInModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.checkInRoom);
  const checkInMutation = useCreateBookingCheckInMutation();

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CheckInFormValues>({
    resolver: yupResolver(checkInSchema),
    defaultValues: {
      guestName: '',
      guestPhone: '',
      checkInDate: toDateInputValue(today),
      checkOutDate: toDateInputValue(tomorrow),
      checkInImmediately: true,
    },
  });

  useEffect(() => {
    if (room) {
      const now = new Date();
      const next = new Date(now);
      next.setDate(now.getDate() + 1);
      reset({
        guestName: '',
        guestPhone: '',
        checkInDate: toDateInputValue(now),
        checkOutDate: toDateInputValue(next),
        checkInImmediately: true,
      });
      checkInMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (!room) return null;

  const checkInVal = watch('checkInDate');
  const checkOutVal = watch('checkOutDate');
  const immediateVal = watch('checkInImmediately');

  const nights = calculateNights(checkInVal, checkOutVal);
  const estimatedTotal = nights * room.basePricePerNight;

  const handleClose = () => {
    dispatch(closeCheckInModal());
  };

  const onSubmit = (values: CheckInFormValues) => {
    checkInMutation.mutate(
      {
        roomId: room.roomId,
        guestName: values.guestName.trim(),
        guestPhone: values.guestPhone.trim(),
        checkInDate: values.checkInDate,
        checkOutDate: values.checkOutDate,
        checkInImmediately: Boolean(values.checkInImmediately),
      },
      {
        onSuccess: () => {
          reset();
          dispatch(closeCheckInModal());
        },
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-lg overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-emerald-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <LogInIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Nhận khách — Phòng P.{room.roomNumber}
              </h2>
              <p className="text-xs text-emerald-200/80">
                {room.roomTypeName} ({room.roomTypeCode}) · Tầng {room.floor} ·{' '}
                {formatVnd(room.basePricePerNight)} / đêm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-emerald-200/70 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {checkInMutation.isError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{checkInMutation.error.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Họ tên khách hàng
              </label>
              <input
                type="text"
                autoFocus
                placeholder="VD: Nguyễn Văn An"
                {...register('guestName')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/15 outline-none transition"
              />
              {errors.guestName && (
                <p className="text-xs text-rose-600 mt-1">{errors.guestName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Số điện thoại
              </label>
              <div className="relative">
                <PhoneIcon
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="tel"
                  placeholder="VD: 0909123456"
                  {...register('guestPhone')}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-ivory-300 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/15 outline-none transition"
                />
              </div>
              {errors.guestPhone && (
                <p className="text-xs text-rose-600 mt-1">{errors.guestPhone.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Ngày nhận phòng
              </label>
              <div className="relative">
                <CalendarIcon
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="date"
                  {...register('checkInDate')}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/15 outline-none transition"
                />
              </div>
              {errors.checkInDate && (
                <p className="text-xs text-rose-600 mt-1">{errors.checkInDate.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Ngày dự kiến trả phòng
              </label>
              <div className="relative">
                <CalendarIcon
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="date"
                  {...register('checkOutDate')}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/15 outline-none transition"
                />
              </div>
              {errors.checkOutDate && (
                <p className="text-xs text-rose-600 mt-1">{errors.checkOutDate.message}</p>
              )}
            </div>
          </div>

          {/* Walk-in vs Reservation toggle */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-ivory-50 border border-ivory-200 cursor-pointer hover:bg-ivory-100/70 transition">
            <input
              type="checkbox"
              {...register('checkInImmediately')}
              className="mt-0.5 w-4 h-4 rounded accent-emerald-600"
            />
            <div>
              <span className="block text-xs font-bold text-obsidian-900">
                Làm thủ tục nhận phòng (Check-in) ngay lập tức
              </span>
              <span className="block text-[11px] text-slate-500 mt-0.5">
                Tạo đơn đặt phòng và chuyển trạng thái phòng P.{room.roomNumber} sang “Đang có khách” ngay.
              </span>
            </div>
          </label>

          {/* Live Pricing Summary */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-900">
                Dự kiến tiền phòng ({nights} đêm)
              </div>
              <div className="text-[11px] text-emerald-700/80 tabular-nums">
                {formatVnd(room.basePricePerNight)} × {nights} đêm
              </div>
            </div>
            <div className="text-lg font-extrabold font-mono text-emerald-900 tabular-nums">
              {formatVnd(estimatedTotal)}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-ivory-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={checkInMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition flex items-center gap-2 disabled:opacity-60"
            >
              {checkInMutation.isPending && <SpinnerIcon size={15} />}
              {checkInMutation.isPending
                ? 'Đang xử lý...'
                : immediateVal
                  ? 'Xác nhận Check-in'
                  : 'Tạo đơn đặt phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
