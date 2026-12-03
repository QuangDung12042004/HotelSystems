import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { useAppDispatch } from '../../../store';
import { logout, setCredentials, StaffUser } from '../../../store/authSlice';
import { pushToast } from '../../../store/uiSlice';
import { LoginFormValues, RegisterStaffFormValues } from '../schemas/authSchemas';

export const useLoginMutation = () => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (data: LoginFormValues) => {
      const response = await axiosClient.post<StaffUser>('/auth/login', data);
      return response.data;
    },
    onSuccess: (userData) => {
      dispatch(setCredentials(userData));
      dispatch(
        pushToast({
          variant: 'success',
          title: `Chào mừng trở lại, ${userData.fullName}`,
          description: `Đăng nhập thành công với quyền ${userData.role}.`,
        })
      );
    },
  });
};

export const useRegisterStaffMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (data: Omit<RegisterStaffFormValues, 'confirmPassword'>) => {
      const response = await axiosClient.post<{ userId: string }>('/auth/register', data);
      return response.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['staff-users'] });
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Tạo tài khoản nhân viên thành công',
          description: `Tài khoản "${variables.userName}" (${variables.role}) đã sẵn sàng sử dụng.`,
        })
      );
    },
  });
};

export const useChangePasswordMutation = () => {
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      await axiosClient.put('/auth/change-password', data);
    },
    onSuccess: () => {
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Đổi mật khẩu thành công',
          description: 'Mật khẩu mới đã được áp dụng và các phiên đăng nhập cũ đã được thu hồi.',
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Đổi mật khẩu thất bại',
          description: err.message,
        })
      );
    },
  });
};

export const useLogoutAllDevicesMutation = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: async () => {
      const response = await axiosClient.post<{ message: string }>('/auth/logout-all');
      return response.data;
    },
    onSuccess: (data) => {
      dispatch(logout());
      queryClient.clear();
      dispatch(
        pushToast({
          variant: 'info',
          title: 'Đã đăng xuất khỏi mọi thiết bị',
          description: data.message,
        })
      );
    },
    onError: (err: Error) => {
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Không thể thu hồi phiên',
          description: err.message,
        })
      );
    },
  });
};
