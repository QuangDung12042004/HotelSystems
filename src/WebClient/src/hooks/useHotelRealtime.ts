import { useEffect } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, AUTH_STORAGE_KEY } from '../api/axiosClient';
import { useAppDispatch } from '../store';
import { logout } from '../store/authSlice';
import { pushToast } from '../store/uiSlice';
import {
  BOOKING_FOLIO_KEY,
  BOOKING_TIMELINE_KEY,
  BOOKINGS_KEY,
} from '../features/bookings/api/bookingQueries';
import { ROOM_RACK_KEY } from '../features/rooms/api/roomQueries';
import { AUDIT_LOGS_KEY } from '../features/audit/api/auditQueries';
import { formatVnd } from '../utils/format';

interface BookingChangedPayload {
  bookingCode: string;
  action: string;
  message: string;
}

interface DepositSubmittedPayload {
  bookingId: string;
  bookingCode: string;
  amount: number;
}

const buildHotelHubUrl = (): string => {
  const base = API_BASE_URL.replace(/\/api\/?$/i, '').replace(/\/$/, '');
  return `${base}/hubs/hotel`;
};

const readLatestStaffToken = (): string => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { accessToken?: string };
    return parsed?.accessToken ?? '';
  } catch {
    return '';
  }
};

/**
 * Kết nối SignalR tới /hubs/hotel cho nhân viên lễ tân / quản lý.
 * Tự động làm mới React Query cache (Sơ đồ phòng, Đặt phòng, Folio) và hiện Toast khi có biến động realtime.
 */
export const useHotelRealtime = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  useEffect(() => {
    const signalREnabled =
      (import.meta as ImportMeta & { env?: { VITE_ENABLE_SIGNALR?: string } }).env
        ?.VITE_ENABLE_SIGNALR === 'true';
    if (!enabled || !signalREnabled) return;

    let disposed = false;

    const connection = new HubConnectionBuilder()
      .withUrl(buildHotelHubUrl(), {
        accessTokenFactory: readLatestStaffToken,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('BookingChanged', (payload: BookingChangedPayload) => {
      if (disposed) return;
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      void queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
      void queryClient.invalidateQueries({ queryKey: BOOKING_FOLIO_KEY });
      void queryClient.invalidateQueries({ queryKey: AUDIT_LOGS_KEY });

      if (payload?.action === 'CreatedOnline') {
        dispatch(
          pushToast({
            variant: 'info',
            title: `Đơn đặt online mới — ${payload.bookingCode}`,
            description: payload.message,
          })
        );
      } else if (payload?.action === 'PaymentAutoVerified') {
        dispatch(
          pushToast({
            variant: 'success',
            title: `VietQR tự động duyệt cọc — ${payload.bookingCode}`,
            description: payload.message,
          })
        );
      }
    });

    connection.on('DepositSubmitted', (payload: DepositSubmittedPayload) => {
      if (disposed) return;
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
      if (payload?.bookingId) {
        void queryClient.invalidateQueries({
          queryKey: [...BOOKING_FOLIO_KEY, payload.bookingId],
        });
      }

      dispatch(
        pushToast({
          variant: 'warning',
          title: `Cọc VietQR mới — ${payload.bookingCode}`,
          description: `Khách vừa khai báo chuyển khoản ${formatVnd(payload.amount)}. Vui lòng mở Folio để đối soát.`,
        })
      );
    });

    connection.on('RoomRackChanged', () => {
      if (disposed) return;
      void queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
    });

    connection.on('SessionRevoked', (payload: { reason?: string }) => {
      if (disposed) return;
      localStorage.removeItem(AUTH_STORAGE_KEY);
      dispatch(logout());
      queryClient.clear();
      dispatch(
        pushToast({
          variant: 'warning',
          title: 'Phiên đăng nhập đã bị thu hồi',
          description:
            payload?.reason || 'Tài khoản của bạn đã bị khóa hoặc thay đổi quyền hạn.',
        })
      );
      void connection.stop().catch(() => {});
    });

    // Chờ 1 nhịp ngắn để tránh ngắt kết nối giữa chừng trong React 19 StrictMode dev double-mount
    const startTimer = window.setTimeout(() => {
      if (disposed) return;
      void connection.start().catch(() => {
        // Bỏ qua lỗi kết nối ban đầu nếu Backend chưa bật; automaticReconnect sẽ tự nối lại
      });
    }, 50);

    return () => {
      disposed = true;
      window.clearTimeout(startTimer);
      void connection.stop().catch(() => {});
    };
  }, [enabled, queryClient, dispatch]);
};
