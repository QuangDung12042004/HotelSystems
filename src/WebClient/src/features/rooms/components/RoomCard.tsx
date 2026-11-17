import React from 'react';
import { RoomRackItem, RoomStatus } from '../types/room.types';
import {
    useCleanRoomMutation,
    useQuickWalkInCheckInMutation,
    useCheckOutMutation,
} from '../types/api/roomQueries';

interface RoomCardProps {
    room: RoomRackItem;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room }) => {
    const cleanMutation = useCleanRoomMutation();
    const walkInMutation = useQuickWalkInCheckInMutation();
    const checkOutMutation = useCheckOutMutation();

    // Cấu hình màu sắc theo trạng thái phòng
    const statusStyles: Record<RoomStatus, { border: string; badge: string; label: string }> = {
        [RoomStatus.Available]: {
            border: 'border-emerald-500 bg-emerald-50/30',
            badge: 'bg-emerald-100 text-emerald-800',
            label: 'Trống - Sẵn sàng',
        },
        [RoomStatus.Occupied]: {
            border: 'border-rose-500 bg-rose-50/30',
            badge: 'bg-rose-100 text-rose-800',
            label: 'Đang có khách',
        },
        [RoomStatus.Dirty]: {
            border: 'border-amber-500 bg-amber-50/30',
            badge: 'bg-amber-100 text-amber-800',
            label: 'Bẩn - Chờ dọn',
        },
        [RoomStatus.Maintenance]: {
            border: 'border-slate-400 bg-slate-100',
            badge: 'bg-slate-200 text-slate-700',
            label: 'Đang bảo trì',
        },
    };

    const currentStyle = statusStyles[room.roomStatus] ?? {
        border: 'border-slate-300',
        badge: 'bg-slate-100 text-slate-700',
        label: String(room.roomStatus || 'Không rõ'),
    };

    const handleQuickCheckIn = () => {
        const guestName = window.prompt(`Nhập tên khách nhận phòng ${room.roomNumber}:`, 'Nguyễn Văn A');
        if (guestName && guestName.trim() !== '') {
            walkInMutation.mutate({ roomId: room.roomId, guestName: guestName.trim() });
        }
    };

    return (
        <div className={`border-l-4 rounded-lg p-4 bg-white shadow-sm border ${currentStyle.border}`}>
            <div className="flex justify-between items-start mb-2">
                <div>
                    <span className="text-xl font-bold text-slate-800">P.{room.roomNumber}</span>
                    <span className="ml-2 text-xs text-slate-500">Tầng {room.floor}</span>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${currentStyle.badge}`}>
                    {currentStyle.label}
                </span>
            </div>

            <div className="text-sm text-slate-600 space-y-1 mb-4">
                <p className="font-medium text-slate-700">
                    {room.roomTypeName} ({room.roomTypeCode})
                </p>
                <p className="text-blue-600 font-semibold">
                    {room.basePricePerNight.toLocaleString('vi-VN')} đ / đêm
                </p>
                {room.currentGuestName && (
                    <div className="mt-2 p-2 bg-rose-100/60 rounded text-xs text-rose-900">
                        <p className="font-semibold">Khách: {room.currentGuestName}</p>
                        <p>Mã đơn: {room.currentBookingCode}</p>
                    </div>
                )}
            </div>

            {/* Nút hành động tương ứng với trạng thái hiện tại */}
            <div className="pt-2 border-t border-slate-200 flex justify-end">
                {room.roomStatus === RoomStatus.Available && (
                    <button
                        onClick={handleQuickCheckIn}
                        disabled={walkInMutation.isPending}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 px-3 rounded transition"
                    >
                        {walkInMutation.isPending ? 'Đang xử lý...' : 'Nhận khách (Check-in)'}
                    </button>
                )}

                {room.roomStatus === RoomStatus.Occupied && room.currentBookingId && (
                    <button
                        onClick={() => checkOutMutation.mutate(room.currentBookingId!)}
                        disabled={checkOutMutation.isPending}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold py-2 px-3 rounded transition"
                    >
                        {checkOutMutation.isPending ? 'Đang trả phòng...' : 'Trả phòng (Check-out)'}
                    </button>
                )}

                {room.roomStatus === RoomStatus.Dirty && (
                    <button
                        onClick={() => cleanMutation.mutate(room.roomId)}
                        disabled={cleanMutation.isPending}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold py-2 px-3 rounded transition"
                    >
                        {cleanMutation.isPending ? 'Đang cập nhật...' : 'Xác nhận Đã dọn sạch'}
                    </button>
                )}
            </div>
        </div>
    );
};