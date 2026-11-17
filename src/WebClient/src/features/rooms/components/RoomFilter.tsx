import React from 'react';
import { useQueryState, parseAsInteger } from 'nuqs';
import { RoomStatus } from '../types/room.types';

export const RoomFilter: React.FC = () => {
    // Đồng bộ trực tiếp với ?floor=...&status=... trên thanh URL trình duyệt
    const [floor, setFloor] = useQueryState('floor', parseAsInteger);
    const [status, setStatus] = useQueryState('status', parseAsInteger);

    return (
        <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-lg shadow-sm border border-slate-200 mb-6">
            <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                    Lọc theo tầng (URL State)
                </label>
                <select
                    value={floor ?? ''}
                    onChange={(e) => setFloor(e.target.value ? Number(e.target.value) : null)}
                    className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="">Tất cả các tầng</option>
                    <option value="1">Tầng 1</option>
                    <option value="2">Tầng 2</option>
                    <option value="3">Tầng 3</option>
                </select>
            </div>

            <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                    Trạng thái phòng
                </label>
                <select
                    value={status ?? ''}
                    onChange={(e) => setStatus(e.target.value ? Number(e.target.value) : null)}
                    className="border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="">Tất cả trạng thái</option>
                    <option value={RoomStatus.Available}>1 - Trống (Available)</option>
                    <option value={RoomStatus.Occupied}>2 - Đang có khách (Occupied)</option>
                    <option value={RoomStatus.Dirty}>3 - Chờ dọn (Dirty)</option>
                    <option value={RoomStatus.Maintenance}>4 - Bảo trì (Maintenance)</option>
                </select>
            </div>

            {(floor !== null || status !== null) && (
                <button
                    onClick={() => {
                        setFloor(null);
                        setStatus(null);
                    }}
                    className="mt-5 text-sm text-red-600 hover:underline font-medium"
                >
                    Xóa bộ lọc
                </button>
            )}
        </div>
    );
};