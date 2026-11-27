import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import { BookingSummaryItem } from '../types/booking.types';

export const BOOKINGS_KEY = ['bookings'] as const;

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

export const useCheckInBookingMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ bookingId }: { bookingId: string; bookingCode: string }) => {
      await axiosClient.put(`/bookings/${bookingId}/check-in`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã Check-in đơn ${vars.bookingCode}`,
          description: 'Trạng thái phòng đã chuyển sang Đang có khách.',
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
