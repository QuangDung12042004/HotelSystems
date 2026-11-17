import { axiosClient } from './../../../../api/axiosClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreateRoomPayload, RoomRackItem } from '../room.types';

// 1. Hook lấy danh sách Sơ đồ phòng (Gọi vào GET /api/rooms/rack -> Dapper -> sp_GetRoomRack)
export const useRoomRackQuery = (floor: number | null, status: number | null) => {
    return useQuery({
        queryKey: ['room-rack', floor, status],
        queryFn: async (): Promise<RoomRackItem[]> => {
            const params: Record<string, number> = {};
            if (floor !== null) params.floor = floor;
            if (status !== null) params.status = status;

            const response = await axiosClient.get<RoomRackItem[]>('/rooms/rack', { params });
            return response.data;
        },
    });
};

// 2. Hook tạo phòng mới (POST /api/rooms)
export const useCreateRoomMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateRoomPayload) => {
            const response = await axiosClient.post<{ id: string }>('/rooms', payload);
            return response.data;
        },
        onSuccess: () => {
            // Tự động làm mới lại sơ đồ phòng ngay sau khi tạo thành công
            queryClient.invalidateQueries({ queryKey: ['room-rack'] });
        },
    });
};

// 3. Hook xác nhận đã dọn sạch phòng (PUT /api/rooms/{id}/clean)
export const useCleanRoomMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (roomId: string) => {
            await axiosClient.put(`/rooms/${roomId}/clean`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room-rack'] });
        },
    });
};

// 4. Hook tạo nhanh Booking và Check-in luôn cho khách lẻ (Walk-in Guest)
export const useQuickWalkInCheckInMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ roomId, guestName }: { roomId: string; guestName: string }) => {
            const today = new Date();
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);

            // Bước A: Tạo đơn Booking
            const bookingRes = await axiosClient.post<{ id: string }>('/bookings', {
                roomId,
                guestName,
                guestPhone: '0909000111',
                checkInDate: today.toISOString(),
                checkOutDate: tomorrow.toISOString(),
            });

            // Bước B: Gọi tiếp API Check-in đơn vừa tạo
            await axiosClient.put(`/bookings/${bookingRes.data.id}/check-in`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room-rack'] });
        },
    });
};

// 5. Hook trả phòng (PUT /api/bookings/{id}/check-out)
export const useCheckOutMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (bookingId: string) => {
            await axiosClient.put(`/bookings/${bookingId}/check-out`, {
                additionalPosCharges: 0,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room-rack'] });
        },
    });
};