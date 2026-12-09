import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeCheckInModal } from '../../../store/uiSlice';
import {
  checkInIdentitySchema,
  CheckInFormValues,
  checkInSchema,
} from '../schemas/roomSchemas';
import { useCreateBookingCheckInMutation } from '../api/roomQueries';
import { ModalPortal } from '../../../components/ModalPortal';
import { GuestSummaryItem } from '../../guests/types/guestCrm.types';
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
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  StarIcon,
} from '../../../components/Icons';

export const CheckInModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.checkInRoom);
  const presetDate = useAppSelector((state) => state.ui.checkInPresetDate);
  const checkInMutation = useCreateBookingCheckInMutation();

  const [matchedGuest, setMatchedGuest] = useState<GuestSummaryItem | null>(null);
  const [lookingUpGuest, setLookingUpGuest] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckInFormValues>({
    resolver: yupResolver(checkInSchema),
    defaultValues: {
      guestName: '',
      guestPhone: '',
      guestEmail: '',
      adults: 1,
      children: 0,
      specialRequests: '',
      checkInDate: toDateInputValue(today),
      checkOutDate: toDateInputValue(tomorrow),
      checkInImmediately: true,
      identityType: 1,
      identityNumber: '',
      nationality: 'VN',
    },
  });

  useEffect(() => {
    if (room) {
      const now = new Date();
      const todayStr = toDateInputValue(now);
      const effectiveIn = presetDate || todayStr;
      const baseDate = new Date(`${effectiveIn}T00:00:00`);
      const next = new Date(baseDate);
      next.setDate(baseDate.getDate() + 1);
      const isFutureDate = effectiveIn > todayStr;

      reset({
        guestName: '',
        guestPhone: '',
        guestEmail: '',
        adults: Math.min(2, room.maxOccupancy || 2),
        children: 0,
        specialRequests: '',
        checkInDate: effectiveIn,
        checkOutDate: toDateInputValue(next),
        checkInImmediately: !isFutureDate,
        identityType: 1,
        identityNumber: '',
        nationality: 'VN',
      });
      setMatchedGuest(null);
      setIdentityError(null);
      checkInMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, presetDate]);

  if (!room) return null;

  const checkInVal = watch('checkInDate');
  const checkOutVal = watch('checkOutDate');
  const immediateVal = watch('checkInImmediately');
  const phoneVal = watch('guestPhone');

  const nights = calculateNights(checkInVal, checkOutVal);
  const estimatedTotal = nights * room.basePricePerNight;

  const handleClose = () => {
    dispatch(closeCheckInModal());
  };

  const handleLookupReturningGuest = async () => {
    const cleanPhone = (phoneVal || '').trim();
    if (cleanPhone.length < 8) return;

    setLookingUpGuest(true);
    try {
      const res = await axiosClient.get<GuestSummaryItem[]>('/guests', {
        params: { q: cleanPhone },
      });
      const digits = cleanPhone.replace(/\D/g, '');
      const normalized = digits.startsWith('84') && digits.length >= 10 ? `0${digits.slice(2)}` : digits;
      const found =
        res.data.find((g) => g.phone.replace(/\D/g, '') === normalized) ?? res.data[0];

      if (found) {
        setMatchedGuest(found);
        setValue('guestName', found.fullName, { shouldValidate: true });
        if (found.email) setValue('guestEmail', found.email);
        if (found.identityType) setValue('identityType', found.identityType);
        if (found.identityNumber) setValue('identityNumber', found.identityNumber);
        if (found.nationality) setValue('nationality', found.nationality);
      } else {
        setMatchedGuest(null);
      }
    } catch {
      setMatchedGuest(null);
    } finally {
      setLookingUpGuest(false);
    }
  };

  const onSubmit = async (values: CheckInFormValues) => {
    setIdentityError(null);

    // Khi làm thủ tục Check-in ngay lập tức, bắt buộc kiểm tra CCCD / Hộ chiếu đúng quy định lưu trú
    if (values.checkInImmediately) {
      try {
        await checkInIdentitySchema.validate({
          identityType: Number(values.identityType) || 1,
          identityNumber: values.identityNumber ?? '',
          nationality: values.nationality || 'VN',
        });
      } catch (err) {
        setIdentityError((err as Error).message);
        return;
      }
    }

    checkInMutation.mutate(
      {
        roomId: room.roomId,
        guestName: values.guestName.trim(),
        guestPhone: values.guestPhone.trim(),
        guestEmail: values.guestEmail?.trim() || undefined,
        adults: Number(values.adults) || 1,
        children: Number(values.children) || 0,
        specialRequests: values.specialRequests?.trim() || undefined,
        checkInDate: values.checkInDate,
        checkOutDate: values.checkOutDate,
        checkInImmediately: Boolean(values.checkInImmediately),
        identityType: Number(values.identityType) || 1,
        identityNumber: values.identityNumber?.trim() || undefined,
        nationality: values.nationality?.trim() || 'VN',
      },
      {
        onSuccess: () => {
          reset();
          setMatchedGuest(null);
          dispatch(closeCheckInModal());
        },
      }
    );
  };

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-xl overflow-hidden animate-scale-in my-auto"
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
                {room.roomTypeName} ({room.roomTypeCode}) · Tối đa {room.maxOccupancy} khách ·{' '}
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
          {(checkInMutation.isError || identityError) && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{identityError || checkInMutation.error?.message}</span>
            </div>
          )}

          {matchedGuest && (
            <div className="p-3 rounded-xl bg-champagne-100/60 border border-champagne-400/50 text-xs text-obsidian-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StarIcon size={14} className="text-champagne-600 shrink-0" />
                <span>
                  Đã nhận diện khách quen: <strong>{matchedGuest.fullName}</strong>
                  {matchedGuest.identityNumber ? ` (${matchedGuest.identityNumber})` : ''}
                </span>
              </div>
              {matchedGuest.isVip && (
                <span className="px-2 py-0.5 rounded-full bg-obsidian-900 text-champagne-300 text-[10px] font-bold">
                  VIP
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Số điện thoại *
              </label>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <PhoneIcon
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="tel"
                    placeholder="VD: 0909123456"
                    {...register('guestPhone')}
                    onBlur={() => {
                      void handleLookupReturningGuest();
                    }}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-ivory-300 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleLookupReturningGuest();
                  }}
                  disabled={lookingUpGuest}
                  title="Tra cứu hồ sơ khách cũ theo SĐT"
                  className="px-3 rounded-xl border border-ivory-300 bg-ivory-50 hover:bg-ivory-100 text-slate-600 text-xs font-semibold transition"
                >
                  {lookingUpGuest ? <SpinnerIcon size={14} /> : <SearchIcon size={14} />}
                </button>
              </div>
              {errors.guestPhone && (
                <p className="text-xs text-rose-600 mt-1">{errors.guestPhone.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Họ tên khách hàng *
              </label>
              <input
                type="text"
                placeholder="VD: Nguyễn Văn An"
                {...register('guestName')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
              />
              {errors.guestName && (
                <p className="text-xs text-rose-600 mt-1">{errors.guestName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Email (tùy chọn)
              </label>
              <input
                type="email"
                placeholder="khach@email.com"
                {...register('guestEmail')}
                className="w-full rounded-xl border border-ivory-300 px-3 py-2 text-sm bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
              />
              {errors.guestEmail && (
                <p className="text-xs text-rose-600 mt-1">{errors.guestEmail.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Người lớn
              </label>
              <input
                type="number"
                min={1}
                max={room.maxOccupancy || 20}
                {...register('adults')}
                className="w-full rounded-xl border border-ivory-300 px-3 py-2 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Trẻ em
              </label>
              <input
                type="number"
                min={0}
                max={20}
                {...register('children')}
                className="w-full rounded-xl border border-ivory-300 px-3 py-2 text-sm font-mono bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
              />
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
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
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
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-ivory-300 text-sm tabular-nums bg-ivory-50/50 focus:bg-white focus:border-emerald-700 outline-none transition"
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
                Bắt buộc khai báo CCCD / Hộ chiếu tạm trú và chuyển P.{room.roomNumber} sang “Đang có khách”.
              </span>
            </div>
          </label>

          {/* Identity Declaration Box when Check-In Immediately is enabled */}
          {immediateVal && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                <ShieldIcon size={14} className="text-emerald-700" />
                <span>Khai báo giấy tờ tùy thân (CCCD / Hộ chiếu) *</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Loại giấy tờ
                  </label>
                  <select
                    {...register('identityType')}
                    className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-700"
                  >
                    <option value={1}>CCCD / CMND</option>
                    <option value={2}>Hộ chiếu (Passport)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Số CCCD / Hộ chiếu *
                  </label>
                  <input
                    type="text"
                    placeholder="079204001234"
                    {...register('identityNumber')}
                    className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-mono uppercase outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Quốc tịch
                  </label>
                  <input
                    type="text"
                    placeholder="VN"
                    {...register('nationality')}
                    className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-mono uppercase outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>
          )}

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
    </ModalPortal>
  );
};
