import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { addGuestBookingReceipt } from '../../../store/guestSlice';
import { pushToast } from '../../../store/uiSlice';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import { calculateNights } from '../../../utils/format';
import {
  FALLBACK_PUBLIC_MENU,
  FALLBACK_PUBLIC_ROOMS,
  GuestBookingReceipt,
  PublicMenuItem,
  PublicRoomItem,
} from '../types/guest.types';

export const PUBLIC_ROOMS_KEY = ['public-rooms'] as const;
export const PUBLIC_POS_MENU_KEY = ['public-pos-menu'] as const;

export interface PublicMenuResult {
  items: PublicMenuItem[];
  isLive: boolean;
}

// Lấy thực đơn nhà hàng công khai cho Website khách hàng (GET /api/pos/menu/public)
export const usePublicPosMenuQuery = () => {
  return useQuery({
    queryKey: PUBLIC_POS_MENU_KEY,
    retry: false,
    queryFn: async (): Promise<PublicMenuResult> => {
      try {
        const response = await axiosClient.get<PublicMenuItem[]>('/pos/menu/public');
        return { items: response.data, isLive: true };
      } catch (err) {
        if (import.meta.env.PROD) {
          throw err;
        }
        return { items: FALLBACK_PUBLIC_MENU, isLive: false };
      }
    },
  });
};

export interface PublicRoomsResult {
  rooms: PublicRoomItem[];
  isLive: boolean;
}

// Lấy danh sách phòng công khai cho Website khách hàng (GET /api/rooms/public)
export const usePublicRoomsQuery = (
  checkIn?: string | null,
  checkOut?: string | null
) => {
  const hasValidRange = Boolean(checkIn && checkOut && checkOut > checkIn);

  return useQuery({
    queryKey: [...PUBLIC_ROOMS_KEY, hasValidRange ? checkIn : null, hasValidRange ? checkOut : null],
    retry: false,
    queryFn: async (): Promise<PublicRoomsResult> => {
      try {
        const params: Record<string, string> = {};
        if (hasValidRange) {
          params.checkIn = `${checkIn}T00:00:00.000Z`;
          params.checkOut = `${checkOut}T00:00:00.000Z`;
        }
        const response = await axiosClient.get<PublicRoomItem[]>('/rooms/public', { params });
        return { rooms: response.data, isLive: true };
      } catch (err) {
        if (import.meta.env.PROD) {
          throw err;
        }
        // Ở chế độ Dev local khi Backend chưa chạy, hiển thị dữ liệu mẫu để preview giao diện
        return { rooms: FALLBACK_PUBLIC_ROOMS, isLive: false };
      }
    },
  });
};

export interface PublicBookingLookupResult {
  id: string;
  bookingCode: string;
  roomNumber: string;
  roomTypeName: string;
  guestName: string;
  maskedPhone: string;
  checkInDate: string;
  checkOutDate: string;
  pricePerNight: number;
  posCharges: number;
  totalAmount: number;
  status: number;
  statusName: string;
  createdAt: string;
  checkInDeadlineUtc: string;
  holdExtensionMinutes: number;
  holdNote?: string | null;
}

export const lookupPublicBooking = async (
  code: string,
  phone: string
): Promise<PublicBookingLookupResult> => {
  const response = await axiosClient.get<PublicBookingLookupResult>('/bookings/public/lookup', {
    params: {
      code: code.trim(),
      phone: phone.trim(),
    },
  });
  return response.data;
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
