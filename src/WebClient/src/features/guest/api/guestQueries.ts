import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import {
  addGuestBookingReceipt,
  setGuestAccount,
  updateGuestBookingReceiptPayment,
} from '../../../store/guestSlice';
import { pushToast } from '../../../store/uiSlice';
import { calculateNights } from '../../../utils/format';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import {
  FALLBACK_PUBLIC_MENU,
  FALLBACK_PUBLIC_ROOMS,
  GuestAccountUser,
  GuestBookingReceipt,
  PublicMenuItem,
  PublicRoomItem,
} from '../types/guest.types';

export const PUBLIC_ROOMS_KEY = ['public-rooms'] as const;
export const PUBLIC_POS_MENU_KEY = ['public-pos-menu'] as const;
export const MY_GUEST_BOOKINGS_KEY = ['my-guest-bookings'] as const;

const IS_PRODUCTION_BUILD = Boolean(
  (import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD
);

export const usePublicRoomsQuery = (checkIn?: string | null, checkOut?: string | null) => {
  return useQuery({
    queryKey: [...PUBLIC_ROOMS_KEY, checkIn || '', checkOut || ''],
    retry: IS_PRODUCTION_BUILD ? 2 : 0,
    queryFn: async (): Promise<{ rooms: PublicRoomItem[]; isLive: boolean }> => {
      try {
        const params: Record<string, string> = {};
        if (checkIn && checkOut && new Date(checkOut) > new Date(checkIn)) {
          params.checkIn = new Date(`${checkIn}T00:00:00.000Z`).toISOString();
          params.checkOut = new Date(`${checkOut}T00:00:00.000Z`).toISOString();
        }
        const res = await axiosClient.get<PublicRoomItem[]>('/rooms/public', { params });
        return { rooms: res.data, isLive: true };
      } catch (err) {
        if (IS_PRODUCTION_BUILD) {
          throw err;
        }
        return { rooms: FALLBACK_PUBLIC_ROOMS, isLive: false };
      }
    },
  });
};

export const usePublicPosMenuQuery = () => {
  return useQuery({
    queryKey: PUBLIC_POS_MENU_KEY,
    retry: IS_PRODUCTION_BUILD ? 2 : 0,
    queryFn: async (): Promise<{ items: PublicMenuItem[]; isLive: boolean }> => {
      try {
        const res = await axiosClient.get<PublicMenuItem[]>('/pos/menu/public');
        return { items: res.data, isLive: true };
      } catch (err) {
        if (IS_PRODUCTION_BUILD) {
          throw err;
        }
        return { items: FALLBACK_PUBLIC_MENU, isLive: false };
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
  paidAmount: number;
  pendingDepositAmount?: number;
  balanceDue: number;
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

export interface CancelPublicBookingInput {
  code: string;
  phone: string;
}

export interface SavedReceiptLookupPrefill {
  activeTab: 'lookup';
  code: string;
  phone: string;
  autoLookup: boolean;
}

/**
 * Prepares lookup tab prefill state from a locally saved guest booking receipt.
 */
export const buildSavedReceiptLookupPrefill = (
  receipt: Pick<GuestBookingReceipt, 'bookingId' | 'bookingCode' | 'guestPhone' | 'syncedToServer'>
): SavedReceiptLookupPrefill => {
  const code = (receipt.bookingCode || receipt.bookingId).trim();
  const phone = receipt.guestPhone.trim();
  return {
    activeTab: 'lookup',
    code,
    phone,
    autoLookup: Boolean(receipt.syncedToServer && code && phone),
  };
};

/**
 * Cancels an eligible guest booking via public self-service endpoint (POST /api/bookings/public/cancel).
 */
export const cancelPublicBooking = async (
  input: CancelPublicBookingInput
): Promise<PublicBookingLookupResult> => {
  const code = input.code.trim();
  const phone = input.phone.trim();

  if (!code || !phone) {
    throw new Error('Vui lòng nhập đầy đủ mã đặt phòng và số điện thoại đã đăng ký.');
  }

  const response = await axiosClient.post<PublicBookingLookupResult>('/bookings/public/cancel', {
    code,
    phone,
  });
  return response.data;
};

export const useCancelPublicBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: cancelPublicBooking,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: PUBLIC_ROOMS_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: MY_GUEST_BOOKINGS_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã hủy đặt phòng ${updated.bookingCode}`,
          description: 'Đơn đặt phòng của bạn đã được hủy thành công.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể hủy đặt phòng',
          description: err.message,
        })
      );
    },
  });
};

export interface SubmitPublicDepositInput {
  code: string;
  phone: string;
  amount: number;
  method?: number;
  transactionRef?: string;
}

export const useSubmitPublicDepositMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (input: SubmitPublicDepositInput): Promise<PublicBookingLookupResult> => {
      const response = await axiosClient.post<PublicBookingLookupResult>('/bookings/public/deposit', {
        code: input.code.trim(),
        phone: input.phone.trim(),
        amount: input.amount,
        method: input.method ?? 4, // PaymentMethod.VietQr
        transactionRef: input.transactionRef?.trim() || null,
      });
      return response.data;
    },
    onSuccess: (updated) => {
      dispatch(
        updateGuestBookingReceiptPayment({
          bookingId: updated.id,
          paidAmount: updated.paidAmount,
          pendingDepositAmount: updated.pendingDepositAmount ?? 0,
          balanceDue: updated.balanceDue,
        })
      );
      queryClient.invalidateQueries({ queryKey: MY_GUEST_BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['booking-folio', updated.id] });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã gửi thông báo đặt cọc cho đơn ${updated.bookingCode}`,
          description:
            'Giao dịch đang ở trạng thái chờ lễ tân đối soát sao kê. Đơn sẽ tự động xác nhận ngay khi tiền về.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Xác nhận đặt cọc thất bại',
          description: err.message,
        })
      );
    },
  });
};

// Đăng ký & Đăng nhập tài khoản thành viên Khách hàng (bảng Guests)
export const useGuestRegisterMutation = () => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      fullName: string;
      phone: string;
      email?: string;
      password: string;
    }): Promise<GuestAccountUser> => {
      const res = await axiosClient.post<GuestAccountUser>('/guests/public/register', {
        fullName: payload.fullName.trim(),
        phone: payload.phone.trim(),
        email: payload.email?.trim() || null,
        password: payload.password,
      });
      return res.data;
    },
    onSuccess: (account) => {
      dispatch(setGuestAccount(account));
      dispatch(
        pushToast({
          variant: 'success',
          title: `Chào mừng ${account.fullName}!`,
          description: 'Tài khoản thành viên ASA Grand đã sẵn sàng.',
        })
      );
    },
  });
};

export const useGuestLoginMutation = () => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      phone: string;
      password: string;
    }): Promise<GuestAccountUser> => {
      const res = await axiosClient.post<GuestAccountUser>('/guests/public/login', {
        phone: payload.phone.trim(),
        password: payload.password,
      });
      return res.data;
    },
    onSuccess: (account) => {
      dispatch(setGuestAccount(account));
      dispatch(
        pushToast({
          variant: 'success',
          title: `Xin chào, ${account.fullName}`,
          description: 'Đã đồng bộ lịch sử đặt phòng và ưu đãi thành viên của bạn.',
        })
      );
    },
  });
};

export const useMyGuestAccountBookingsQuery = (guestToken?: string | null) => {
  return useQuery({
    queryKey: [...MY_GUEST_BOOKINGS_KEY, guestToken ?? ''],
    enabled: Boolean(guestToken),
    queryFn: async (): Promise<PublicBookingLookupResult[]> => {
      const res = await axiosClient.get<PublicBookingLookupResult[]>('/guests/public/me/bookings', {
        headers: {
          Authorization: `Bearer ${guestToken}`,
        },
      });
      return res.data;
    },
  });
};

export const useChangeGuestPasswordMutation = (guestToken?: string | null) => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: { currentPassword: string; newPassword: string }): Promise<void> => {
      if (!guestToken) {
        throw new Error('Vui lòng đăng nhập tài khoản thành viên trước khi đổi mật khẩu.');
      }

      await axiosClient.put(
        '/guests/public/me/change-password',
        {
          currentPassword: payload.currentPassword,
          newPassword: payload.newPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${guestToken}`,
          },
        }
      );
    },
    onSuccess: () => {
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đổi mật khẩu thành công',
          description: 'Mật khẩu tài khoản thành viên ASA Grand của bạn đã được cập nhật.',
        })
      );
    },
  });
};

export interface StayPriceQuoteDto {
  roomId: string;
  roomNumber: string;
  totalNights: number;
  weekendNights: number;
  basePricePerNight: number;
  baseRoomTotal: number;
  weekendSurchargePercent: number;
  weekendSurchargeAmount: number;
  roomSubTotal: number;
  vipDiscountAmount: number;
  promoCode?: string | null;
  promoDiscountAmount: number;
  promoMessage?: string | null;
  finalTotal: number;
}

export const useStayPriceQuoteQuery = (
  roomId: string | undefined,
  checkInDate: string,
  checkOutDate: string,
  isVip: boolean,
  promoCode: string,
  enabled: boolean
) => {
  return useQuery({
    queryKey: ['stay-price-quote', roomId, checkInDate, checkOutDate, isVip, promoCode],
    enabled: enabled && Boolean(roomId) && Boolean(checkInDate) && Boolean(checkOutDate),
    retry: 0,
    queryFn: async (): Promise<StayPriceQuoteDto> => {
      const res = await axiosClient.get<StayPriceQuoteDto>('/promos/public/quote', {
        params: {
          roomId,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          isVip,
          promoCode: promoCode.trim() || undefined,
        },
      });
      return res.data;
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
  adults?: number;
  children?: number;
  specialRequests?: string;
  promoCode?: string;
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

        const res = await axiosClient.post<{
          id: string;
          bookingCode?: string;
          totalAmount?: number;
        }>('/bookings/public', {
          roomId: input.room.roomId,
          guestName: input.guestName,
          guestPhone: input.guestPhone,
          guestEmail: input.guestEmail || null,
          checkInDate: checkInIso,
          checkOutDate: checkOutIso,
          adults: input.adults ?? 1,
          children: input.children ?? 0,
          specialRequests: input.specialRequests || null,
          promoCode: input.promoCode?.trim() || null,
        });

        const serverTotal = res.data.totalAmount ?? totalAmount;

        return {
          bookingId: res.data.id,
          bookingCode: res.data.bookingCode || res.data.id,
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
          totalAmount: serverTotal,
          paidAmount: 0,
          balanceDue: serverTotal,
          specialRequests: input.specialRequests,
          createdAt: new Date().toISOString(),
          syncedToServer: true,
        };
      }

      // Chế độ preview khi backend chưa chạy
      const localId = `LOCAL-${Date.now().toString(36).toUpperCase()}`;
      return {
        bookingId: localId,
        bookingCode: localId,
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
        paidAmount: 0,
        balanceDue: totalAmount,
        specialRequests: input.specialRequests,
        createdAt: new Date().toISOString(),
        syncedToServer: false,
      };
    },
    onSuccess: (receipt) => {
      dispatch(addGuestBookingReceipt(receipt));
      queryClient.invalidateQueries({ queryKey: PUBLIC_ROOMS_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: MY_GUEST_BOOKINGS_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đặt phòng thành công!',
          description: receipt.syncedToServer
            ? `Đơn ${receipt.bookingCode} (P.${receipt.roomNumber}) đã được gửi tới lễ tân. Bạn có thể đặt cọc VietQR ngay.`
            : `Đã lưu phiếu đặt phòng tạm cho P.${receipt.roomNumber}.`,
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
