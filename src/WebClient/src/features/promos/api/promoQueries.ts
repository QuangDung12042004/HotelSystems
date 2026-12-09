import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { BOOKINGS_KEY, BOOKING_FOLIO_KEY, BOOKING_TIMELINE_KEY } from '../../bookings/api/bookingQueries';
import { AUDIT_LOGS_KEY } from '../../audit/api/auditQueries';

export interface PromoCodeItem {
  id: string;
  code: string;
  description: string;
  discountType: 1 | 2; // 1 = Percent, 2 = FixedAmount
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount: number;
  validFromUtc: string;
  validToUtc: string;
  maxUses: number;
  currentUses: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreatePromoCodeInput {
  code: string;
  description: string;
  discountType: 1 | 2;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount: number;
  validFromUtc: string;
  validToUtc: string;
  maxUses: number;
}

export interface SimulateVietQrResult {
  matched: boolean;
  alreadyProcessed: boolean;
  bookingCode?: string | null;
  bookingId?: string | null;
  paymentId?: string | null;
  message: string;
}

export const PROMOS_KEY = ['promos'] as const;

export const usePromoCodesQuery = () => {
  return useQuery({
    queryKey: PROMOS_KEY,
    queryFn: async (): Promise<PromoCodeItem[]> => {
      const response = await axiosClient.get<PromoCodeItem[]>('/promos');
      return response.data;
    },
  });
};

export const useCreatePromoCodeMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (input: CreatePromoCodeInput): Promise<PromoCodeItem> => {
      const response = await axiosClient.post<PromoCodeItem>('/promos', input);
      return response.data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: PROMOS_KEY });
      queryClient.invalidateQueries({ queryKey: AUDIT_LOGS_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã tạo mã giảm giá ${created.code}`,
          description: created.description,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể tạo mã giảm giá',
          description: err.message,
        })
      );
    },
  });
};

export const useTogglePromoCodeMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (input: { id: string; isActive: boolean }) => {
      await axiosClient.put(`/promos/${input.id}/toggle`, { isActive: input.isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROMOS_KEY });
      queryClient.invalidateQueries({ queryKey: AUDIT_LOGS_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: 'Đã cập nhật trạng thái mã giảm giá',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useSimulateVietQrWebhookMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (input: {
      bookingCode: string;
      amount: number;
      transactionId?: string;
    }): Promise<SimulateVietQrResult> => {
      const response = await axiosClient.post<SimulateVietQrResult>(
        '/webhooks/vietqr/simulate',
        input
      );
      return response.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
      queryClient.invalidateQueries({ queryKey: AUDIT_LOGS_KEY });
      dispatch(
        pushToast({
          variant: res.matched ? 'success' : 'warning',
          title: res.matched ? 'Webhook VietQR đã khớp đơn' : 'Webhook chưa khớp đơn',
          description: res.message,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Giả lập Webhook thất bại',
          description: err.message,
        })
      );
    },
  });
};
