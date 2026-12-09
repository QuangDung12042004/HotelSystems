import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { addCustomRoomType, pushToast } from '../../../store/uiSlice';
import {
  CheckOutPayload,
  CreateBookingCheckInPayload,
  CreateRoomPayload,
  CreateRoomTypePayload,
  RoomRackItem,
  RoomTypeOption,
} from '../types/room.types';

export const ROOM_RACK_KEY = ['room-rack'] as const;
export const ROOM_TYPES_KEY = ['room-types'] as const;

export const useRoomTypesQuery = () => {
  return useQuery({
    queryKey: ROOM_TYPES_KEY,
    queryFn: async (): Promise<RoomTypeOption[]> => {
      const response = await axiosClient.get<RoomTypeOption[]>('/rooms/types');
      return response.data;
    },
  });
};

// 1. Lấy sơ đồ phòng (GET /api/rooms/rack -> Dapper -> sp_GetRoomRack)
export const useRoomRackQuery = (
  floor: number | null,
  status: number | null,
  enabled = true
) => {
  return useQuery({
    queryKey: [...ROOM_RACK_KEY, floor, status],
    enabled,
    queryFn: async (): Promise<RoomRackItem[]> => {
      const params: Record<string, number> = {};
      if (floor !== null) params.floor = floor;
      if (status !== null) params.status = status;

      const response = await axiosClient.get<RoomRackItem[]>('/rooms/rack', { params });
      return response.data;
    },
  });
};

// 2. Tạo phòng vật lý mới (POST /api/rooms)
export const useCreateRoomMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: CreateRoomPayload) => {
      const response = await axiosClient.post<{ id: string }>('/rooms', payload);
      return response.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã thêm phòng P.${variables.roomNumber}`,
          description: `Phòng mới tại tầng ${variables.floor} đã được cập nhật vào sơ đồ.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể tạo phòng mới',
          description: err.message,
        })
      );
    },
  });
};

// 3. Tạo hạng phòng mới (POST /api/rooms/types)
export const useCreateRoomTypeMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: CreateRoomTypePayload) => {
      const response = await axiosClient.post<{ id: string }>('/rooms/types', payload);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_TYPES_KEY });
      dispatch(
        addCustomRoomType({
          id: data.id,
          code: variables.code.trim().toUpperCase(),
          name: variables.name.trim(),
          maxOccupancy: variables.maxOccupancy,
          defaultPricePerNight: variables.defaultPricePerNight,
        })
      );
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã tạo hạng phòng ${variables.code.toUpperCase()}`,
          description: `${variables.name} đã sẵn sàng để gán cho các phòng mới.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể tạo hạng phòng',
          description: err.message,
        })
      );
    },
  });
};

// 4. Xác nhận đã dọn sạch phòng (PUT /api/rooms/{id}/clean)
export const useCleanRoomMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ roomId }: { roomId: string; roomNumber: string }) => {
      await axiosClient.put(`/rooms/${roomId}/clean`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Phòng P.${variables.roomNumber} đã sẵn sàng`,
          description: 'Trạng thái phòng đã chuyển sang Trống — Sẵn sàng đón khách.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật dọn phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};

// 5. Đặt phòng & Nhận khách (POST /api/bookings + tùy chọn PUT /api/bookings/{id}/check-in)
export const useCreateBookingCheckInMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (payload: CreateBookingCheckInPayload) => {
      // Dùng cùng mốc 00:00:00Z để phép trừ (checkOutDate - checkInDate).Days trong Booking.cs luôn >= 1 đêm
      const checkInIso = new Date(`${payload.checkInDate}T00:00:00.000Z`).toISOString();
      const checkOutIso = new Date(`${payload.checkOutDate}T00:00:00.000Z`).toISOString();

      const bookingRes = await axiosClient.post<{ id: string }>('/bookings', {
        roomId: payload.roomId,
        guestName: payload.guestName,
        guestPhone: payload.guestPhone,
        guestEmail: payload.guestEmail || null,
        adults: payload.adults ?? 1,
        children: payload.children ?? 0,
        specialRequests: payload.specialRequests || null,
        checkInDate: checkInIso,
        checkOutDate: checkOutIso,
      });

      if (payload.checkInImmediately) {
        await axiosClient.put(`/bookings/${bookingRes.data.id}/check-in`, {
          identityType: payload.identityType ?? 1,
          identityNumber: payload.identityNumber?.trim() || null,
          nationality: payload.nationality?.trim() || 'VN',
        });
      }

      return bookingRes.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['booking-timeline'] });
      queryClient.invalidateQueries({ queryKey: ['guests-crm'] });
      dispatch(
        pushToast({
          variant: 'success',
          title: variables.checkInImmediately
            ? 'Nhận phòng (Check-in) thành công'
            : 'Đã tạo đơn đặt phòng mới',
          description: `Khách hàng ${variables.guestName} đã được ghi nhận vào hệ thống.`,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Thao tác nhận phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};

// 6. Trả phòng kèm phụ thu POS (PUT /api/bookings/{id}/check-out)
export const useCheckOutMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      bookingId,
      additionalPosCharges,
      paymentMethod,
      transactionRef,
    }: CheckOutPayload & { roomNumber: string }) => {
      await axiosClient.put(`/bookings/${bookingId}/check-out`, {
        additionalPosCharges,
        paymentMethod: paymentMethod ?? null,
        transactionRef: transactionRef?.trim() || null,
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['booking-timeline'] });
      queryClient.invalidateQueries({ queryKey: ['booking-folio', variables.bookingId] });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Hoàn tất trả phòng P.${variables.roomNumber}`,
          description: 'Hóa đơn đã được chốt và trạng thái phòng đã được cập nhật.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Trả phòng (Check-out) thất bại',
          description: err.message,
        })
      );
    },
  });
};

// 7. Bật / Tắt bảo trì phòng (PUT /api/rooms/{id}/maintenance)
export const useToggleMaintenanceMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      roomId,
      enableMaintenance,
    }: {
      roomId: string;
      roomNumber: string;
      enableMaintenance: boolean;
    }) => {
      await axiosClient.put(`/rooms/${roomId}/maintenance`, { enableMaintenance });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: variables.enableMaintenance
            ? `Đã đưa P.${variables.roomNumber} vào bảo trì`
            : `Phòng P.${variables.roomNumber} đã mở lại`,
          description: variables.enableMaintenance
            ? 'Phòng đã tạm khóa đón khách và đặt phòng trực tuyến.'
            : 'Phòng đã chuyển sang Chờ dọn dẹp (Dirty) để buồng phòng kiểm tra vệ sinh trước khi mở bán.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật trạng thái bảo trì thất bại',
          description: err.message,
        })
      );
    },
  });
};

// 8. Cập nhật thông tin phòng (PUT /api/rooms/{id})
export const useUpdateRoomMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      roomId,
      roomTypeId,
      floor,
      basePricePerNight,
    }: {
      roomId: string;
      roomNumber: string;
      roomTypeId: string;
      floor: number;
      basePricePerNight: number;
    }) => {
      await axiosClient.put(`/rooms/${roomId}`, {
        roomTypeId,
        floor,
        basePricePerNight,
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã cập nhật P.${variables.roomNumber}`,
          description: 'Thông tin tầng, hạng phòng và giá niêm yết đã được lưu.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};

// 9. Xóa mềm phòng (DELETE /api/rooms/{id})
export const useDeleteRoomMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({ roomId }: { roomId: string; roomNumber: string }) => {
      await axiosClient.delete(`/rooms/${roomId}`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'info',
          title: `Đã xóa phòng P.${variables.roomNumber}`,
          description: 'Phòng đã được gỡ khỏi sơ đồ hoạt động.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể xóa phòng',
          description: err.message,
        })
      );
    },
  });
};

// 10. Cập nhật hạng phòng (PUT /api/rooms/types/{id})
export const useUpdateRoomTypeMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      roomTypeId,
      name,
      maxOccupancy,
      defaultPricePerNight,
    }: {
      roomTypeId: string;
      name: string;
      maxOccupancy: number;
      defaultPricePerNight: number;
    }) => {
      await axiosClient.put(`/rooms/types/${roomTypeId}`, {
        name,
        maxOccupancy,
        defaultPricePerNight,
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ROOM_TYPES_KEY });
      queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã cập nhật hạng ${variables.name}`,
          description: 'Biểu giá và sức chứa mới đã được lưu.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật hạng phòng thất bại',
          description: err.message,
        })
      );
    },
  });
};
