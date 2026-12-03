import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { PUBLIC_POS_MENU_KEY } from '../../guest/api/guestQueries';
import { BOOKING_FOLIO_KEY, BOOKINGS_KEY } from '../../bookings/api/bookingQueries';
import { ROOM_RACK_KEY } from '../../rooms/api/roomQueries';
import {
  CreateMenuItemPayload,
  CreatePosOrderPayload,
  CreatePosOrderResponse,
  MenuItem,
  PosOrderDto,
  PosOrdersFilterParams,
  PosOrderStatus,
  PosPaymentMethod,
  PosSummaryDto,
  UpdateMenuItemPayload,
} from '../types/pos.types';

export const POS_MENU_KEY = ['pos-menu'] as const;
export const POS_ALL_MENU_KEY = ['pos-menu-all'] as const;
export const POS_ORDERS_KEY = ['pos-orders'] as const;
export const POS_SUMMARY_KEY = ['pos-summary'] as const;

export const getPosOrderStatusLabel = (status: PosOrderStatus): string => {
  switch (status) {
    case PosOrderStatus.Pending:
      return 'Chờ bếp';
    case PosOrderStatus.Preparing:
      return 'Đang chế biến';
    case PosOrderStatus.Served:
      return 'Đã phục vụ';
    case PosOrderStatus.Completed:
      return 'Hoàn tất';
    case PosOrderStatus.Cancelled:
      return 'Đã hủy';
    default:
      return 'Không rõ';
  }
};

export const usePosMenuQuery = () => {
  return useQuery({
    queryKey: POS_MENU_KEY,
    queryFn: async (): Promise<MenuItem[]> => {
      const response = await axiosClient.get<MenuItem[]>('/pos/menu');
      return response.data;
    },
  });
};

export const useAllPosMenuQuery = (enabled: boolean) => {
  return useQuery({
    queryKey: POS_ALL_MENU_KEY,
    enabled,
    queryFn: async (): Promise<MenuItem[]> => {
      const response = await axiosClient.get<MenuItem[]>('/pos/menu/all');
      return response.data;
    },
  });
};

export const usePosOrdersQuery = (filters?: PosOrdersFilterParams) => {
  return useQuery({
    queryKey: [
      ...POS_ORDERS_KEY,
      filters?.status ?? '',
      filters?.paymentMethod ?? '',
      filters?.search?.trim() ?? '',
      filters?.limit ?? 50,
    ],
    queryFn: async (): Promise<PosOrderDto[]> => {
      const params: Record<string, string | number> = {};
      if (filters?.status) params.status = filters.status;
      if (filters?.paymentMethod) params.paymentMethod = filters.paymentMethod;
      if (filters?.search?.trim()) params.search = filters.search.trim();
      if (filters?.limit) params.limit = filters.limit;

      const response = await axiosClient.get<PosOrderDto[]>('/pos/orders', { params });
      return response.data;
    },
  });
};

export const usePosSummaryQuery = () => {
  return useQuery({
    queryKey: POS_SUMMARY_KEY,
    queryFn: async (): Promise<PosSummaryDto> => {
      const response = await axiosClient.get<PosSummaryDto>('/pos/summary');
      return response.data;
    },
  });
};

export const useCreatePosOrderMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: CreatePosOrderPayload): Promise<CreatePosOrderResponse> => {
      const response = await axiosClient.post<CreatePosOrderResponse>('/pos/orders', payload);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });

      if (variables.paymentMethod === PosPaymentMethod.ChargeToRoom) {
        queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
        queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
        queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
        window.setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
          queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
          queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
        }, 1200);
      }

      if (data.warning) {
        dispatch(
          pushToast({
            variant: 'warning',
            title: `Đã tạo đơn ${data.orderCode}`,
            description: data.warning,
          })
        );
      } else {
        dispatch(
          pushToast({
            variant: 'success',
            title: `Đã tạo đơn ${data.orderCode}`,
            description:
              variables.paymentMethod === PosPaymentMethod.ChargeToRoom
                ? `Đã đồng bộ phí treo bill ${variables.roomNumber ? `P.${variables.roomNumber}` : 'vào phòng'} sang HotelService.`
                : 'Đơn thanh toán tiền mặt đã được ghi nhận và chuyển xuống bếp.',
          })
        );
      }
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể tạo đơn POS',
          description: err.message,
        })
      );
    },
  });
};

export const useUpdatePosOrderStatusMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: string;
      orderCode: string;
      status: PosOrderStatus;
    }): Promise<PosOrderDto> => {
      const response = await axiosClient.put<PosOrderDto>(`/pos/orders/${orderId}/status`, {
        status,
      });
      return response.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Cập nhật đơn ${vars.orderCode}`,
          description: `Trạng thái mới: ${getPosOrderStatusLabel(vars.status)}.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể cập nhật trạng thái đơn',
          description: err.message,
        })
      );
    },
  });
};

export const useCancelPosOrderMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      orderId,
      reason,
    }: {
      orderId: string;
      orderCode: string;
      reason?: string;
    }): Promise<PosOrderDto> => {
      const response = await axiosClient.put<PosOrderDto>(`/pos/orders/${orderId}/cancel`, {
        reason: reason?.trim() || null,
      });
      return response.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã hủy đơn ${vars.orderCode}`,
          description: 'Đơn hàng đã chuyển sang trạng thái Đã hủy.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể hủy đơn POS',
          description: err.message,
        })
      );
    },
  });
};

export const useCreateMenuItemMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: CreateMenuItemPayload) => {
      const response = await axiosClient.post<MenuItem>('/pos/menu', payload);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: PUBLIC_POS_MENU_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã thêm món ${data.code}`,
          description: `${data.name} (${data.category}) đã có mặt trong thực đơn POS.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể thêm món',
          description: err.message,
        })
      );
    },
  });
};

export const useUpdateMenuItemMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ id, name, price, category, description }: UpdateMenuItemPayload) => {
      const response = await axiosClient.put<MenuItem>(`/pos/menu/${id}`, {
        name,
        price,
        category,
        description,
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: PUBLIC_POS_MENU_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã cập nhật món ${data.code}`,
          description: 'Thông tin món ăn mới đã được lưu.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật món thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useToggleMenuAvailabilityMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      id,
      isAvailable,
    }: {
      id: string;
      name: string;
      isAvailable: boolean;
    }) => {
      await axiosClient.put(`/pos/menu/${id}/availability`, { isAvailable });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: PUBLIC_POS_MENU_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: vars.isAvailable ? `Đã mở bán "${vars.name}"` : `Đã tạm ẩn "${vars.name}"`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật trạng thái món thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useDeleteMenuItemMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ id }: { id: string; name: string }) => {
      await axiosClient.delete(`/pos/menu/${id}`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
      queryClient.invalidateQueries({ queryKey: PUBLIC_POS_MENU_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã xóa món "${vars.name}"`,
          description: 'Món ăn đã được gỡ khỏi thực đơn nhà hàng.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể xóa món ăn',
          description: err.message,
        })
      );
    },
  });
};

export const useRetrySyncOrderMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ orderId }: { orderId: string; orderCode: string }) => {
      const response = await axiosClient.post<{ orderCode: string; syncStatus: string }>(
        `/pos/orders/${orderId}/retry-sync`
      );
      return response.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
      window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
        queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
        queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
      }, 1200);
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đồng bộ lại ${vars.orderCode} thành công`,
          description: 'Phí dịch vụ đã được ghi nhận vào Folio phòng trên HotelService.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Đồng bộ đơn POS thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useRetryAllFailedPosOrdersMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async () => {
      const response = await axiosClient.post<{
        total: number;
        succeeded: number;
        failed: number;
      }>('/pos/orders/retry-failed');
      return response.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
      dispatch(
        pushToast({
          variant: res.failed > 0 ? 'warning' : 'success',
          title:
            res.total === 0
              ? 'Không còn đơn nào lỗi đồng bộ'
              : `Đã đồng bộ ${res.succeeded}/${res.total} đơn sang phòng`,
          description:
            res.failed > 0
              ? `Vẫn còn ${res.failed} đơn chưa gửi được. Vui lòng kiểm tra trạng thái Checked-In của phòng.`
              : 'Tất cả khoản phí nhà hàng đã cập nhật vào hóa đơn phòng.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Đồng bộ hàng loạt thất bại',
          description: err.message,
        })
      );
    },
  });
};
