import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeGuestAuthModal } from '../../../store/guestSlice';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  useGuestLoginMutation,
  useGuestRegisterMutation,
} from '../api/guestQueries';
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  HotelIcon,
  PhoneIcon,
  SpinnerIcon,
} from '../../../components/Icons';

export const GuestAuthModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.guest.isGuestAuthModalOpen);
  const loginMutation = useGuestLoginMutation();
  const registerMutation = useGuestRegisterMutation();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setLocalError(null);
    loginMutation.reset();
    registerMutation.reset();
    dispatch(closeGuestAuthModal());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (mode === 'login') {
      loginMutation.mutate({ phone, password });
      return;
    }

    if (password.length < 6) {
      setLocalError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Mật khẩu xác nhận không khớp.');
      return;
    }

    registerMutation.mutate({ fullName, phone, email, password });
  };

  const isPending = loginMutation.isPending || registerMutation.isPending;
  const serverError =
    mode === 'login' ? loginMutation.error?.message : registerMutation.error?.message;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[80] bg-forest-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        onClick={handleClose}
      >
        <div
          className="bg-white rounded-3xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in my-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-5 bg-forest-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-forest-950 flex items-center justify-center">
                <HotelIcon size={19} />
              </div>
              <div>
                <h2 className="text-base font-bold">Thành viên ASA Sanctuary</h2>
                <p className="text-xs text-slate-300">
                  Đồng bộ đơn đặt phòng, tích điểm VIP &amp; đặt cọc nhanh
                </p>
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

          {/* Mode Tabs */}
          <div className="px-6 pt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setLocalError(null);
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setLocalError(null);
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
              }`}
            >
              Đăng ký tài khoản
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {(localError || serverError) && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircleIcon size={15} className="shrink-0 mt-0.5" />
                <span>{localError || serverError}</span>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Quân"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Số điện thoại *
              </label>
              <div className="relative">
                <PhoneIcon
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0909123456"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-ivory-300 bg-ivory-50/50 font-mono text-sm outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email nhận hóa đơn &amp; xác nhận (tùy chọn)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mật khẩu *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-obsidian-900"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Xác nhận mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-obsidian-950 text-sm font-bold shadow-gold-glow transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isPending ? <SpinnerIcon size={16} /> : <CheckIcon size={16} />}
              {mode === 'login' ? 'Đăng nhập ngay' : 'Tạo tài khoản thành viên'}
            </button>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
