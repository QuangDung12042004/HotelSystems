import React, { useState } from 'react';
import {
  useChangePasswordMutation,
  useLogoutAllDevicesMutation,
} from './api/authMutations';
import { ModalPortal } from '../../components/ModalPortal';
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  KeyIcon,
  LogOutIcon,
  SpinnerIcon,
} from '../../components/Icons';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
}) => {
  const mutation = useChangePasswordMutation();
  const logoutAllMutation = useLogoutAllDevicesMutation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setLocalError(null);
    mutation.reset();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (newPassword.length < 6) {
      setLocalError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    if (currentPassword === newPassword) {
      setLocalError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    mutation.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => handleClose(),
      }
    );
  };

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[80] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeyIcon size={17} className="text-champagne-400" />
            <div>
              <h3 className="text-sm font-bold">Đổi mật khẩu tài khoản</h3>
              <p className="text-[11px] text-slate-400">
                Bảo mật tài khoản nhân viên định kỳ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {(localError || mutation.isError) && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircleIcon size={15} className="shrink-0 mt-0.5" />
              <span>{localError || mutation.error?.message}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Mật khẩu hiện tại *
            </label>
            <input
              type="password"
              required
              autoFocus
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2 text-sm outline-none focus:bg-white focus:border-obsidian-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Mật khẩu mới (tối thiểu 6 ký tự) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2 text-sm outline-none focus:bg-white focus:border-obsidian-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Xác nhận mật khẩu mới *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2 text-sm outline-none focus:bg-white focus:border-obsidian-900"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ivory-200">
            <button
              type="button"
              disabled={logoutAllMutation.isPending}
              onClick={() => logoutAllMutation.mutate(undefined, { onSuccess: () => handleClose() })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition disabled:opacity-60"
            >
              <LogOutIcon size={13} />
              {logoutAllMutation.isPending ? 'Đang thu hồi...' : 'Đăng xuất mọi thiết bị'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-60"
              >
                {mutation.isPending ? <SpinnerIcon size={14} /> : <CheckIcon size={14} />}
                Cập nhật mật khẩu
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
};
