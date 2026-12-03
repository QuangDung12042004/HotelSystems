import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { BOOKINGS_KEY } from '../../bookings/api/bookingQueries';
import {
  GuestDetailItem,
  GuestSummaryItem,
  UpdateGuestPayload,
} from '../types/guestCrm.types';

export const GUESTS_CRM_KEY = ['guests-crm'] as const;

export const useGuestsCrmQuery = (keyword: string, enabled = true) => {
  return useQuery({
    queryKey: [...GUESTS_CRM_KEY, keyword.trim()],
    enabled,
    queryFn: async (): Promise<GuestSummaryItem[]> => {
      const params: Record<string, string> = {};
      if (keyword.trim()) params.q = keyword.trim();
      const res = await axiosClient.get<GuestSummaryItem[]>('/guests', { params });
      return res.data;
    },
  });
};

export const useGuestDetailQuery = (guestId: string | null) => {
  return useQuery({
    queryKey: [...GUESTS_CRM_KEY, 'detail', guestId],
    enabled: Boolean(guestId),
    queryFn: async (): Promise<GuestDetailItem> => {
      const res = await axiosClient.get<GuestDetailItem>(`/guests/${guestId}`);
      return res.data;
    },
  });
};

export const useUpdateGuestMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: UpdateGuestPayload) => {
      const { id, ...body } = payload;
      await axiosClient.put(`/guests/${id}`, body);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: GUESTS_CRM_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đã lưu hồ sơ khách hàng',
          description: `Thông tin của ${vars.fullName} đã được cập nhật.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật hồ sơ thất bại',
          description: err.message,
        })
      );
    },
  });
};
