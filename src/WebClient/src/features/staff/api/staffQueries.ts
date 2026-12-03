import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { pushToast } from '../../../store/uiSlice';
import { StaffUserItem } from '../types/staff.types';

export const STAFF_USERS_KEY = ['staff-users'] as const;

export const useStaffUsersQuery = () => {
  return useQuery({
    queryKey: STAFF_USERS_KEY,
    queryFn: async (): Promise<StaffUserItem[]> => {
      const response = await axiosClient.get<StaffUserItem[]>('/users');
      return response.data;
    },
  });
};

export const useToggleUserStatusMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      userId,
      isActive,
    }: {
      userId: string;
      userName: string;
      isActive: boolean;
    }) => {
      await axiosClient.put(`/users/${userId}/status`, { isActive });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: STAFF_USERS_KEY });
      dispatch(
        pushToast({
          variant: vars.isActive ? 'success' : 'info',
          title: vars.isActive
            ? `Đã kích hoạt @${vars.userName}`
            : `Đã khóa tài khoản @${vars.userName}`,
          description: vars.isActive
            ? 'Nhân viên có thể đăng nhập lại bình thường.'
            : 'Toàn bộ phiên Refresh Token đã bị thu hồi ngay lập tức.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cập nhật trạng thái nhân viên thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useResetUserPasswordMutation = () => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      userId,
      newPassword,
    }: {
      userId: string;
      userName: string;
      newPassword: string;
    }) => {
      await axiosClient.put(`/users/${userId}/reset-password`, { newPassword });
    },
    onSuccess: (_data, vars) => {
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã đặt lại mật khẩu cho @${vars.userName}`,
          description: 'Nhân viên cần đăng nhập lại bằng mật khẩu mới.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Reset mật khẩu thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useUpdateUserRoleMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async ({
      userId,
      role,
    }: {
      userId: string;
      userName: string;
      role: string;
    }) => {
      await axiosClient.put(`/users/${userId}/role`, { role });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: STAFF_USERS_KEY });
      dispatch(
        pushToast({
          variant: 'success',
          title: `Đã đổi vai trò @${vars.userName} → ${vars.role}`,
          description: 'Phân quyền mới sẽ có hiệu lực ở lần đăng nhập kế tiếp.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Đổi vai trò thất bại',
          description: err.message,
        })
      );
    },
  });
};

export interface EmailDeliveryRecord {
  timestampUtc: string;
  toEmail: string;
  subject: string;
  status: 'Sent' | 'Preview' | 'Failed' | string;
  error?: string | null;
}

export interface EmailStatusSnapshot {
  isSmtpConfigured: boolean;
  smtpHost?: string | null;
  fromAddress: string;
  recentEmails: EmailDeliveryRecord[];
}

export const EMAIL_STATUS_KEY = ['staff-email-status'] as const;

export const useEmailStatusQuery = () => {
  return useQuery({
    queryKey: EMAIL_STATUS_KEY,
    queryFn: async (): Promise<EmailStatusSnapshot> => {
      const response = await axiosClient.get<EmailStatusSnapshot>('/auth/email-status');
      return response.data;
    },
  });
};

export const useSendTestEmailMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (toEmail: string) => {
      const response = await axiosClient.post<{
        isSmtpConfigured: boolean;
        message: string;
      }>('/auth/test-email', { toEmail });
      return response.data;
    },
    onSuccess: (data) => {
      window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: EMAIL_STATUS_KEY });
      }, 600);
      dispatch(
        pushToast({
          variant: data.isSmtpConfigured ? 'success' : 'info',
          title: 'Đã đưa email kiểm thử vào hàng đợi',
          description: data.message,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Gửi email kiểm thử thất bại',
          description: err.message,
        })
      );
    },
  });
};
