import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import {
  BookingFolioDto,
  BookingSummaryItem,
  BookingTimelineItem,
  FolioItemType,
  PaymentMethod,
  PaymentType,
} from '../types/booking.types';

export const BOOKINGS_KEY = ['bookings'] as const;
export const BOOKING_TIMELINE_KEY = ['booking-timeline'] as const;
export const BOOKING_FOLIO_KEY = ['booking-folio'] as const;

export const useBookingTimelineQuery = (fromDate: string, toDate: string) => {
  return useQuery({
    queryKey: [...BOOKING_TIMELINE_KEY, fromDate, toDate],
    enabled: Boolean(fromDate && toDate),
    queryFn: async (): Promise<BookingTimelineItem[]> => {
      const res = await axiosClient.get<BookingTimelineItem[]>('/bookings/timeline', {
        params: { from: fromDate, to: toDate },
      });
      return res.data;
    },
  });
};

export const useBookingsQuery = (status: number | null, keyword: string) => {
  return useQuery({
    queryKey: [...BOOKINGS_KEY, status, keyword],
    queryFn: async (): Promise<BookingSummaryItem[]> => {
      const params: Record<string, string | number> = {};
      if (status !== null) params.status = status;
      if (keyword.trim()) params.q = keyword.trim();
      const res = await axiosClient.get<BookingSummaryItem[]>('/bookings', { params });
      return res.data;
    },
  });
};

export const useConfirmBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ bookingId }: { bookingId: string; bookingCode: string }) => {
      await axiosClient.put(`/bookings/${bookingId}/confirm`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã xác nhận đơn ${vars.bookingCode}`,
          description: 'Đơn đặt phòng đã chuyển sang trạng thái Chờ nhận phòng (Confirmed).',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Xác nhận đơn thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useVerifyBookingPaymentMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      bookingId,
      paymentId,
    }: {
      bookingId: string;
      paymentId: string;
    }) => {
      await axiosClient.put(`/bookings/${bookingId}/payments/${paymentId}/verify`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đã xác minh tiền cọc',
          description: 'Số tiền đã được ghi nhận vào hóa đơn và tự động xác nhận đơn nếu đang Pending.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Xác minh giao dịch thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useRejectBookingPaymentMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      bookingId,
      paymentId,
      reason,
    }: {
      bookingId: string;
      paymentId: string;
      reason?: string;
    }) => {
      await axiosClient.put(`/bookings/${bookingId}/payments/${paymentId}/reject`, {
        reason: reason?.trim() || null,
      });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: 'Đã từ chối giao dịch cọc',
          description: 'Giao dịch đã được đánh dấu từ chối trên sổ cái hóa đơn.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Từ chối giao dịch thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useCheckInBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      bookingId,
      identityType,
      identityNumber,
      nationality,
    }: {
      bookingId: string;
      bookingCode: string;
      identityType?: number;
      identityNumber?: string;
      nationality?: string;
    }) => {
      await axiosClient.put(`/bookings/${bookingId}/check-in`, {
        identityType,
        identityNumber: identityNumber?.trim() || null,
        nationality: nationality?.trim() || 'VN',
      });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: ['guests-crm'] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã Check-in đơn ${vars.bookingCode}`,
          description: 'Đã cập nhật giấy tờ lưu trú và chuyển phòng sang Đang có khách.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Nhận phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useCancelBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ bookingId }: { bookingId: string; bookingCode: string }) => {
      await axiosClient.put(`/bookings/${bookingId}/cancel`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã hủy đơn ${vars.bookingCode}`,
          description: 'Lịch phòng đã được giải phóng cho khách khác đặt.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Hủy đơn thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useExtendBookingHoldMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      bookingId,
      minutes,
      note,
    }: {
      bookingId: string;
      bookingCode: string;
      minutes: number;
      note?: string;
    }) => {
      await axiosClient.put(`/bookings/${bookingId}/extend-hold`, { minutes, note });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã giữ phòng thêm ${vars.minutes} phút`,
          description: `Đơn ${vars.bookingCode} đã được cập nhật hạn nhận phòng.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể gia hạn giữ phòng',
          description: err.message,
        })
      );
    },
  });
};

export const useBookingFolioQuery = (bookingId: string | null) => {
  return useQuery({
    queryKey: [...BOOKING_FOLIO_KEY, bookingId],
    enabled: Boolean(bookingId),
    queryFn: async (): Promise<BookingFolioDto> => {
      const res = await axiosClient.get<BookingFolioDto>(`/bookings/${bookingId}/folio`);
      return res.data;
    },
  });
};

export const useAddFolioItemMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      bookingId: string;
      type: FolioItemType;
      description: string;
      amount: number;
      referenceCode?: string;
    }) => {
      const res = await axiosClient.post<{ id: string }>(
        `/bookings/${payload.bookingId}/folio-items`,
        {
          type: payload.type,
          description: payload.description,
          amount: payload.amount,
          referenceCode: payload.referenceCode || null,
        }
      );
      return res.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đã ghi nhận vào Sổ cái Folio',
          description: vars.description,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể thêm khoản mục Folio',
          description: err.message,
        })
      );
    },
  });
};

export const useRecordPaymentMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      bookingId: string;
      amount: number;
      method: PaymentMethod;
      type: PaymentType;
      note?: string;
      transactionRef?: string;
    }) => {
      const res = await axiosClient.post<{ id: string }>(
        `/bookings/${payload.bookingId}/payments`,
        {
          amount: payload.amount,
          method: payload.method,
          type: payload.type,
          note: payload.note || null,
          transactionRef: payload.transactionRef || null,
        }
      );
      return res.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title:
            vars.type === PaymentType.Refund
              ? 'Đã ghi nhận hoàn tiền'
              : vars.type === PaymentType.Deposit
                ? 'Đã ghi nhận tiền đặt cọc'
                : 'Đã ghi nhận thanh toán',
          description: 'Số dư công nợ của đơn đặt phòng đã được cập nhật.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Ghi nhận thanh toán thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useChangeRoomMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      bookingId: string;
      bookingCode: string;
      newRoomId: string;
      newRoomNumber: string;
      reason?: string;
      applyPriceDifference: boolean;
    }) => {
      await axiosClient.put(`/bookings/${payload.bookingId}/change-room`, {
        newRoomId: payload.newRoomId,
        reason: payload.reason?.trim() || null,
        applyPriceDifference: payload.applyPriceDifference,
      });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã chuyển đơn ${vars.bookingCode} sang P.${vars.newRoomNumber}`,
          description: 'Sơ đồ phòng và sổ cái Folio (nếu có chênh lệch giá) đã được cập nhật.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Đổi phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useExtendStayMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      bookingId: string;
      bookingCode: string;
      newCheckOutDate: string;
    }) => {
      const isoDate = new Date(`${payload.newCheckOutDate}T00:00:00.000Z`).toISOString();
      await axiosClient.put(`/bookings/${payload.bookingId}/extend-stay`, {
        newCheckOutDate: isoDate,
      });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã gia hạn lưu trú đơn ${vars.bookingCode}`,
          description: 'Ngày trả phòng mới và dòng tiền phòng bổ sung đã được ghi vào Folio.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Gia hạn lưu trú thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useEarlyCheckOutMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: {
      bookingId: string;
      bookingCode: string;
      actualCheckOutDate: string;
      penaltyAmount: number;
      paymentMethod?: PaymentMethod;
      transactionRef?: string;
    }) => {
      const isoDate = new Date(`${payload.actualCheckOutDate}T00:00:00.000Z`).toISOString();
      await axiosClient.put(`/bookings/${payload.bookingId}/early-check-out`, {
        actualCheckOutDate: isoDate,
        penaltyAmount: payload.penaltyAmount,
        paymentMethod: payload.paymentMethod ?? null,
        transactionRef: payload.transactionRef?.trim() || null,
      });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: [...BOOKING_FOLIO_KEY, vars.bookingId] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Hoàn tất trả phòng sớm — ${vars.bookingCode}`,
          description: 'Lịch phòng các đêm còn lại đã được giải phóng và hóa đơn đã chốt.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Trả phòng sớm thất bại',
          description: err.message,
        })
      );
    },
  });
};
