import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeCheckOutModal } from '../../../store/uiSlice';
import { CheckOutFormValues, checkOutSchema } from '../schemas/roomSchemas';
import { useCheckOutMutation } from '../api/roomQueries';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
} from '../../../utils/format';
import {
  AlertCircleIcon,
  CloseIcon,
  LogOutIcon,
  ReceiptIcon,
  SpinnerIcon,
} from '../../../components/Icons';

const POS_PRESETS = [
  { label: '+50k', amount: 50_000 },
  { label: '+100k', amount: 100_000 },
  { label: '+200k', amount: 200_000 },
  { label: '+500k', amount: 500_000 },
];

export const CheckOutModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.checkOutRoom);
  const checkOutMutation = useCheckOutMutation();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckOutFormValues>({
    resolver: yupResolver(checkOutSchema),
    defaultValues: {
      additionalPosCharges: 0,
    },
  });

  useEffect(() => {
    if (room) {
      reset({ additionalPosCharges: 0 });
      checkOutMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (!room || !room.currentBookingId) return null;

  const extraCharges = Number(watch('additionalPosCharges')) || 0;
  const nights = calculateNights(room.checkInDate, room.checkOutDate);
  const roomSubtotal = nights * room.basePricePerNight;
  const grandTotal = roomSubtotal + Math.max(0, extraCharges);

  const handleClose = () => {
    dispatch(closeCheckOutModal());
  };

  const addPreset = (delta: number) => {
    setValue('additionalPosCharges', Math.max(0, extraCharges) + delta, {
      shouldValidate: true,
    });
  };

  const onSubmit = (values: CheckOutFormValues) => {
    checkOutMutation.mutate(
      {
        bookingId: room.currentBookingId!,
        additionalPosCharges: values.additionalPosCharges,
        roomNumber: room.roomNumber,
      },
      {
        onSuccess: () => {
          reset();
          dispatch(closeCheckOutModal());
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
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-rose-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
              <ReceiptIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Trả phòng & Chốt hóa đơn — P.{room.roomNumber}
              </h2>
              <p className="text-xs text-rose-200/80">
                {room.currentGuestName} · {room.currentBookingCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-rose-200/70 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
          {checkOutMutation.isError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{checkOutMutation.error.message}</span>
            </div>
          )}

          {/* Stay Info Summary */}
          <div className="rounded-xl bg-ivory-50 border border-ivory-200 p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Hạng phòng</span>
              <span className="font-semibold text-obsidian-900">
                {room.roomTypeName} ({room.roomTypeCode})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Thời gian lưu trú</span>
              <span className="font-semibold text-obsidian-900 tabular-nums">
                {formatDateVi(room.checkInDate)} → {formatDateVi(room.checkOutDate)} ({nights} đêm)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tiền phòng cơ bản</span>
              <span className="font-mono font-bold text-obsidian-900 tabular-nums">
                {formatVnd(roomSubtotal)}
              </span>
            </div>
          </div>

          {/* POS Additional Charges */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Phụ thu POS / Minibar / Dịch vụ (VNĐ)
              </label>
              {extraCharges > 0 && (
                <button
                  type="button"
                  onClick={() => setValue('additionalPosCharges', 0, { shouldValidate: true })}
                  className="text-[11px] text-rose-600 hover:underline font-medium"
                >
                  Đặt về 0
                </button>
              )}
            </div>

            <input
              type="number"
              min={0}
              step={10000}
              {...register('additionalPosCharges')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 outline-none transition"
            />
            {errors.additionalPosCharges && (
              <p className="text-xs text-rose-600 mt-1">
                {errors.additionalPosCharges.message}
              </p>
            )}

            {/* Quick POS Chips */}
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {POS_PRESETS.map((preset) => (
                <button
                  key={preset.amount}
                  type="button"
                  onClick={() => addPreset(preset.amount)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-ivory-100 hover:bg-ivory-200 text-obsidian-900 border border-ivory-200 transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grand Total */}
          <div className="rounded-xl bg-obsidian-900 text-white p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-300">Tổng thanh toán dự kiến</div>
              <div className="text-[11px] text-slate-400">
                Đã bao gồm phụ thu POS
              </div>
            </div>
            <div className="text-xl font-extrabold font-mono text-champagne-400 tabular-nums">
              {formatVnd(grandTotal)}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-ivory-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={checkOutMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition flex items-center gap-2 disabled:opacity-60"
            >
              {checkOutMutation.isPending ? (
                <SpinnerIcon size={15} />
              ) : (
                <LogOutIcon size={15} />
              )}
              {checkOutMutation.isPending ? 'Đang trả phòng...' : 'Xác nhận Check-out'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
