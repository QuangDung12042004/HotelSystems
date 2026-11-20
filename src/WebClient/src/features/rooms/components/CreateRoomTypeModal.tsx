import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeCreateRoomTypeModal } from '../../../store/uiSlice';
import {
  CreateRoomTypeFormValues,
  createRoomTypeSchema,
} from '../schemas/roomSchemas';
import { useCreateRoomTypeMutation } from '../api/roomQueries';
import { formatVnd } from '../../../utils/format';
import {
  AlertCircleIcon,
  CloseIcon,
  LayersIcon,
  SpinnerIcon,
} from '../../../components/Icons';

export const CreateRoomTypeModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.ui.isCreateRoomTypeModalOpen);
  const createTypeMutation = useCreateRoomTypeMutation();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CreateRoomTypeFormValues>({
    resolver: yupResolver(createRoomTypeSchema),
    defaultValues: {
      code: '',
      name: '',
      maxOccupancy: 2,
      defaultPricePerNight: 1500000,
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        code: '',
        name: '',
        maxOccupancy: 2,
        defaultPricePerNight: 1500000,
      });
      createTypeMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const watchedPrice = watch('defaultPricePerNight');

  const handleClose = () => {
    dispatch(closeCreateRoomTypeModal());
  };

  const onSubmit = (data: CreateRoomTypeFormValues) => {
    createTypeMutation.mutate(
      {
        code: data.code.trim().toUpperCase(),
        name: data.name.trim(),
        maxOccupancy: data.maxOccupancy,
        defaultPricePerNight: data.defaultPricePerNight,
      },
      {
        onSuccess: () => {
          reset();
          dispatch(closeCreateRoomTypeModal());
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
        <div className="px-6 py-5 bg-obsidian-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-champagne-500/20 text-champagne-400 flex items-center justify-center">
              <LayersIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">Tạo hạng phòng mới</h2>
              <p className="text-xs text-slate-400">
                Thiết lập hạng phòng tiêu chuẩn & giá mặc định
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {createTypeMutation.isError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{createTypeMutation.error.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Mã hạng phòng
              </label>
              <input
                type="text"
                placeholder="VD: STD, SUP, VIP"
                {...register('code')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono uppercase bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.code && (
                <p className="text-xs text-rose-600 mt-1">{errors.code.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Sức chứa tối đa
              </label>
              <input
                type="number"
                min={1}
                max={20}
                {...register('maxOccupancy')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.maxOccupancy && (
                <p className="text-xs text-rose-600 mt-1">{errors.maxOccupancy.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Tên hạng phòng
            </label>
            <input
              type="text"
              placeholder="VD: Executive City Panorama"
              {...register('name')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
            />
            {errors.name && (
              <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Giá niêm yết mặc định (VNĐ)
              </label>
              {Number(watchedPrice) >= 0 && !Number.isNaN(Number(watchedPrice)) && (
                <span className="font-mono text-xs font-bold text-champagne-600 tabular-nums">
                  {formatVnd(Number(watchedPrice) || 0)}
                </span>
              )}
            </div>
            <input
              type="number"
              step={50000}
              min={0}
              {...register('defaultPricePerNight')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
            />
            {errors.defaultPricePerNight && (
              <p className="text-xs text-rose-600 mt-1">
                {errors.defaultPricePerNight.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-ivory-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={createTypeMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-obsidian-900 hover:bg-obsidian-800 text-white shadow-soft transition flex items-center gap-2 disabled:opacity-60"
            >
              {createTypeMutation.isPending && <SpinnerIcon size={15} />}
              {createTypeMutation.isPending ? 'Đang lưu...' : 'Tạo hạng phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
