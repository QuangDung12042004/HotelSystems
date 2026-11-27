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
