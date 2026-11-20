import React from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../store';
import { closeRegisterStaffModal } from '../../store/uiSlice';
import {
  AlertCircleIcon,
  CloseIcon,
  SpinnerIcon,
  UserPlusIcon,
} from '../../components/Icons';
import { RegisterStaffFormValues, registerStaffSchema } from './schemas/authSchemas';
import { useRegisterStaffMutation } from './api/authMutations';

export const RegisterStaffModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.ui.isRegisterStaffModalOpen);
  const registerMutation = useRegisterStaffMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RegisterStaffFormValues>({
    resolver: yupResolver(registerStaffSchema),
    defaultValues: {
      userName: '',
      fullName: '',
      role: 'Receptionist',
      password: '',
      confirmPassword: '',
    },
  });

  if (!isOpen) return null;

  const handleClose = () => {
    registerMutation.reset();
    reset();
    dispatch(closeRegisterStaffModal());
  };

  const onSubmit = (values: RegisterStaffFormValues) => {
    registerMutation.mutate(
      {
        userName: values.userName,
        fullName: values.fullName,
        role: values.role,
        password: values.password,
      },
      {
        onSuccess: () => {
          reset();
          dispatch(closeRegisterStaffModal());
        },
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-obsidian-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-champagne-500/20 text-champagne-400 flex items-center justify-center">
              <UserPlusIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">Thêm tài khoản nhân viên</h2>
              <p className="text-xs text-slate-400">Cấp quyền truy cập hệ thống ASA PMS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {registerMutation.isError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{(registerMutation.error as Error).message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Tên đăng nhập
              </label>
              <input
                type="text"
                placeholder="VD: letan_ca2"
                {...register('userName')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.userName && (
                <p className="text-xs text-rose-600 mt-1">{errors.userName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Vai trò (Role)
              </label>
              <select
                {...register('role')}
                className="w-full rounded-xl border border-ivory-300 px-3 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              >
                <option value="Manager">Manager (Quản lý)</option>
                <option value="Admin">Admin (Quản trị)</option>
                <option value="Receptionist">Receptionist (Lễ tân)</option>
                <option value="Cashier">Cashier (Thu ngân)</option>
              </select>
              {errors.role && (
                <p className="text-xs text-rose-600 mt-1">{errors.role.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Họ và tên nhân viên
            </label>
            <input
              type="text"
              placeholder="VD: Trần Hải Đăng"
              {...register('fullName')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
            />
            {errors.fullName && (
              <p className="text-xs text-rose-600 mt-1">{errors.fullName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Mật khẩu
              </label>
              <input
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                {...register('password')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.password && (
                <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Xác nhận mật khẩu
              </label>
              <input
                type="password"
                placeholder="Nhập lại mật khẩu"
                {...register('confirmPassword')}
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2.5 text-sm bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 outline-none transition"
              />
              {errors.confirmPassword && (
                <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-ivory-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-obsidian-900 hover:bg-obsidian-800 text-white transition flex items-center gap-2 disabled:opacity-60"
            >
              {registerMutation.isPending && <SpinnerIcon size={15} />}
              {registerMutation.isPending ? 'Đang tạo...' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
