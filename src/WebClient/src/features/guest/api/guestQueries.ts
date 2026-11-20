import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { addGuestBookingReceipt } from '../../../store/guestSlice';
import { pushToast } from '../../../store/uiSlice';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import { calculateNights } from '../../../utils/format';
import {
  FALLBACK_PUBLIC_ROOMS,
  GuestBookingReceipt,
  PublicRoomItem,
} from '../types/guest.types';

export const PUBLIC_ROOMS_KEY = ['public-rooms'] as const;

export interface PublicRoomsResult {
  rooms: PublicRoomItem[];
  isLive: boolean;
}

// Lấy danh sách phòng công khai cho Website khách hàng (GET /api/rooms/public)
export const usePublicRoomsQuery = () => {
  return useQuery({
    queryKey: PUBLIC_ROOMS_KEY,
    retry: false,
    queryFn: async (): Promise<PublicRoomsResult> => {
      try {
        const response = await axiosClient.get<PublicRoomItem[]>('/rooms/public');
        return { rooms: response.data, isLive: true };
      } catch {
        // Nếu Backend chưa rebuild để mở /api/rooms/public, hiển thị dữ liệu mẫu chuẩn để trang khách hàng vẫn trải nghiệm mượt
        return { rooms: FALLBACK_PUBLIC_ROOMS, isLive: false };
      }
    },
  });
};

export interface SubmitGuestBookingInput {
  room: PublicRoomItem;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkInDate: string;
  checkOutDate: string;
  specialRequests?: string;
}

// Đặt phòng trực tuyến từ Website khách hàng (POST /api/bookings/public)
export const useCreateGuestBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (input: SubmitGuestBookingInput): Promise<GuestBookingReceipt> => {
      const nights = calculateNights(input.checkInDate, input.checkOutDate);
      const totalAmount = nights * input.room.basePricePerNight;

      // Nếu là phòng thật từ DB, gọi thẳng POST /api/bookings/public
      if (!input.room.isDemoFallback) {
        const checkInIso = new Date(`${input.checkInDate}T00:00:00.000Z`).toISOString();
        const checkOutIso = new Date(`${input.checkOutDate}T00:00:00.000Z`).toISOString();

        const res = await axiosClient.post<{ id: string }>('/bookings/public', {
          roomId: input.room.roomId,
          guestName: input.guestName,
          guestPhone: input.guestPhone,
          checkInDate: checkInIso,
          checkOutDate: checkOutIso,
        });

        return {
          bookingId: res.data.id,
          roomId: input.room.roomId,
          roomNumber: input.room.roomNumber,
          roomTypeName: input.room.roomTypeName,
          roomTypeCode: input.room.roomTypeCode,
          guestName: input.guestName,
          guestPhone: input.guestPhone,
          guestEmail: input.guestEmail,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          nights,
          totalAmount,
          specialRequests: input.specialRequests,
          createdAt: new Date().toISOString(),
          syncedToServer: true,
        };
      }

      // Chế độ preview khi backend chưa restart endpoint public
      return {
        bookingId: `LOCAL-${Date.now().toString(36).toUpperCase()}`,
        roomId: input.room.roomId,
        roomNumber: input.room.roomNumber,
        roomTypeName: input.room.roomTypeName,
        roomTypeCode: input.room.roomTypeCode,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        guestEmail: input.guestEmail,
        checkInDate: input.checkInDate,
        checkOutDate: input.checkOutDate,
        nights,
        totalAmount,
        specialRequests: input.specialRequests,
        createdAt: new Date().toISOString(),
        syncedToServer: false,
      };
    },
    onSuccess: (receipt) => {
      dispatch(addGuestBookingReceipt(receipt));
      queryClient.invalidateQueries({ queryKey: PUBLIC_ROOMS_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đặt phòng thành công!',
          description: receipt.syncedToServer
            ? `Đơn đặt phòng P.${receipt.roomNumber} đã được gửi trực tiếp tới lễ tân ASA Grand.`
            : `Đã lưu phiếu đặt phòng tạm cho P.${receipt.roomNumber} (khởi động lại Backend để đồng bộ SQL Server).`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể hoàn tất đặt phòng',
          description: err.message,
        })
      );
    },
  });
};
