import React from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../store';
import { closeCreateRoomModal } from '../../../store/uiSlice';
import { createRoomSchema, CreateRoomFormValues } from '../types//schemas/createRoomSchema';
import { useCreateRoomMutation } from '../types/api/roomQueries';

export const CreateRoomModal: React.FC = () => {
    const dispatch = useDispatch();
    const { isCreateRoomModalOpen, defaultRoomTypeId } = useSelector((state: RootState) => state.ui);
    const createRoomMutation = useCreateRoomMutation();

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<CreateRoomFormValues>({
        resolver: yupResolver(createRoomSchema),
        values: {
            roomNumber: '',
            floor: 1,
            roomTypeId: defaultRoomTypeId,
            basePricePerNight: 1200000,
        },
    });

    if (!isCreateRoomModalOpen) return null;

    const onSubmit = (data: CreateRoomFormValues) => {
        createRoomMutation.mutate(data, {
            onSuccess: () => {
                reset();
                dispatch(closeCreateRoomModal());
            },
        });
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-bold text-slate-800">Tạo Phòng Vật Lý Mới</h2>
                    <button
                        onClick={() => dispatch(closeCreateRoomModal())}
                        className="text-slate-400 hover:text-slate-600 font-bold"
                    >
                        ✕
                    </button>
                </div>

                {/* Hiển thị lỗi trả về từ AsaExceptionMiddleware (.NET 8) nếu trùng số phòng */}
                {createRoomMutation.isError && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-300 text-red-700 text-sm rounded-md">
                        {createRoomMutation.error.message}
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Số phòng</label>
                        <input
                            type="text"
                            placeholder="VD: 102, 201..."
                            {...register('roomNumber')}
                            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                        />
                        {errors.roomNumber && (
                            <p className="text-xs text-red-600 mt-1">{errors.roomNumber.message}</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Tầng</label>
                        <input
                            type="number"
                            {...register('floor')}
                            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                        />
                        {errors.floor && <p className="text-xs text-red-600 mt-1">{errors.floor.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                            Mã Hạng Phòng (RoomTypeId - GUID)
                        </label>
                        <input
                            type="text"
                            placeholder="Dán GUID của RoomType vào đây"
                            {...register('roomTypeId')}
                            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm font-mono text-xs"
                        />
                        {errors.roomTypeId && (
                            <p className="text-xs text-red-600 mt-1">{errors.roomTypeId.message}</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                            Giá phòng mỗi đêm (VNĐ)
                        </label>
                        <input
                            type="number"
                            step="50000"
                            {...register('basePricePerNight')}
                            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                        />
                        {errors.basePricePerNight && (
                            <p className="text-xs text-red-600 mt-1">{errors.basePricePerNight.message}</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t">
                        <button
                            type="button"
                            onClick={() => dispatch(closeCreateRoomModal())}
                            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-md"
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={createRoomMutation.isPending}
                            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md"
                        >
                            {createRoomMutation.isPending ? 'Đang lưu...' : 'Lưu Phòng Mới'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};