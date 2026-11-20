import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeCreateRoomModal,
  openCreateRoomTypeModal,
} from '../../../store/uiSlice';
import { RoomTypeOption } from '../types/room.types';
import { CreateRoomFormValues, createRoomSchema } from '../schemas/roomSchemas';
import { useCreateRoomMutation } from '../api/roomQueries';
import { formatVnd } from '../../../utils/format';
import {
  AlertCircleIcon,
  BedIcon,
  CloseIcon,
  PlusIcon,
  SpinnerIcon,
} from '../../../components/Icons';

interface CreateRoomModalProps {
  roomTypes: RoomTypeOption[];
}

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({ roomTypes }) => {
  const dispatch = useAppDispatch();
  const { isCreateRoomModalOpen, defaultRoomTypeId } = useAppSelector((state) => state.ui);
  const createRoomMutation = useCreateRoomMutation();
  const [manualGuid, setManualGuid] = useState(false);

  const initialTypeId = defaultRoomTypeId || roomTypes[0]?.id || '';
  const initialPrice =
    roomTypes.find((t) => t.id === initialTypeId)?.defaultPricePerNight ?? 1200000;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateRoomFormValues>({
    resolver: yupResolver(createRoomSchema),
    defaultValues: {
      roomNumber: '',
      floor: 1,
      roomTypeId: initialTypeId,
      basePricePerNight: initialPrice,
    },
  });

  useEffect(() => {
    if (isCreateRoomModalOpen) {
      const targetId = defaultRoomTypeId || roomTypes[0]?.id || '';
      const matched = roomTypes.find((t) => t.id === targetId);
      reset({
        roomNumber: '',
        floor: 1,
        roomTypeId: targetId,
        basePricePerNight: matched?.defaultPricePerNight ?? 1200000,
      });
      setManualGuid(roomTypes.length === 0);
      createRoomMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCreateRoomModalOpen, defaultRoomTypeId]);

  if (!isCreateRoomModalOpen) return null;

  const watchedPrice = watch('basePricePerNight');

  const handleClose = () => {
    dispatch(closeCreateRoomModal());
  };

  const handleRoomTypeSelect = (selectedId: string) => {
    setValue('roomTypeId', selectedId, { shouldValidate: true });
    const matched = roomTypes.find((t) => t.id === selectedId);
    if (matched) {
      setValue('basePricePerNight', matched.defaultPricePerNight, {
        shouldValidate: true,
      });
    }
  };

  const onSubmit = (data: CreateRoomFormValues) => {
    createRoomMutation.mutate(data, {
      onSuccess: () => {
        reset();
        dispatch(closeCreateRoomModal());
      },
    });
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
        <div className="px-6 py-5 bg-obsidian-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-champagne-500/20 text-champagne-400 flex items-center justify-center">
              <BedIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">Thêm phòng vật lý mới</h2>
              <p className="text-xs text-slate-400">
                Khởi tạo phòng mới và tự động hiển thị lên sơ đồ phòng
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
          {createRoomMutation.isError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{createRoomMutation.error.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Số phòng
              </label>
              <input
                type="text"
                placeholder="VD: 103, 202, 305..."
                {...register('roomNumber')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-semibold bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.roomNumber && (
                <p className="text-xs text-rose-600 mt-1">{errors.roomNumber.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Vị trí tầng
              </label>
              <input
                type="number"
                min={1}
                {...register('floor')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.floor && (
                <p className="text-xs text-rose-600 mt-1">{errors.floor.message}</p>
              )}
            </div>
          </div>

          {/* Room Type Picker */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Hạng phòng
              </label>
              <div className="flex items-center gap-3 text-[11px]">
                {roomTypes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualGuid((prev) => !prev)}
                    className="text-slate-500 hover:text-obsidian-900 font-medium underline underline-offset-2"
                  >
                    {manualGuid ? 'Chọn từ danh sách' : 'Nhập GUID thủ công'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    dispatch(closeCreateRoomModal());
                    dispatch(openCreateRoomTypeModal());
                  }}
                  className="inline-flex items-center gap-0.5 text-champagne-600 hover:text-obsidian-900 font-semibold"
                >
                  <PlusIcon size={12} /> Tạo hạng mới
                </button>
              </div>
            </div>

            {!manualGuid && roomTypes.length > 0 ? (
              <select
                {...register('roomTypeId')}
                onChange={(e) => handleRoomTypeSelect(e.target.value)}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              >
                <option value="">— Chọn hạng phòng —</option>
                {roomTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    [{type.code}] {type.name} — {formatVnd(type.defaultPricePerNight)} ({type.maxOccupancy} khách)
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Dán UUID/GUID của hạng phòng vào đây..."
                {...register('roomTypeId')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 font-mono text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
            )}

            {errors.roomTypeId && (
              <p className="text-xs text-rose-600 mt-1">{errors.roomTypeId.message}</p>
            )}
          </div>

          {/* Base Price */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Giá cơ bản mỗi đêm (VNĐ)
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
              {...register('basePricePerNight')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm font-mono font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
            />
            {errors.basePricePerNight && (
              <p className="text-xs text-rose-600 mt-1">
                {errors.basePricePerNight.message}
              </p>
            )}
          </div>

          {/* Actions */}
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
              disabled={createRoomMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-obsidian-900 hover:bg-obsidian-800 text-white shadow-soft transition flex items-center gap-2 disabled:opacity-60"
            >
              {createRoomMutation.isPending && <SpinnerIcon size={15} />}
              {createRoomMutation.isPending ? 'Đang lưu...' : 'Lưu phòng mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
