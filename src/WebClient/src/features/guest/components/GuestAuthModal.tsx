import React, { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeGuestAuthModal } from '../../../store/guestSlice';
import { ModalPortal } from '../../../components/ModalPortal';
import { RoyalSanctuaryCrest } from '../../../components/ForestAtmosphere';
import {
  useGuestLoginMutation,
  useGuestRegisterMutation,
} from '../api/guestQueries';
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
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
        className="fixed inset-0 z-[80] bg-[#06120D]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
        onClick={handleClose}
      >
        <div
          className="bg-[#FAF6EE] text-forest-950 rounded-t-2xl sm:rounded-md border-t sm:border border-champagne-500/45 shadow-elevated w-full max-w-md overflow-hidden animate-sheet-up sm:animate-scale-in sm:my-auto max-h-[92dvh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Royal Emerald Header */}
          <div className="px-5 sm:px-6 py-4 sm:py-5 bg-[#091A13] border-b border-champagne-400/30 text-ivory-50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <RoyalSanctuaryCrest size="sm" className="text-champagne-300" />
              <div>
                <h2 className="font-display text-lg font-medium leading-tight text-ivory-50">
                  Thành viên ASA Sanctuary
                </h2>
                <p className="text-xs text-champagne-300 mt-0.5">
                  Tích điểm VIP &amp; đồng bộ lịch sử lưu trú
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm text-ivory-200/75 hover:text-ivory-50 hover:bg-forest-800 transition"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {/* Underlined Mode Tabs */}
          <div className="px-5 sm:px-6 pt-2 flex border-b border-champagne-500/30 bg-[#F2ECE0]/70">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setLocalError(null);
              }}
              className={`flex-1 min-h-[44px] py-3 text-xs font-semibold uppercase tracking-[0.14em] border-b-2 -mb-px transition-colors ${
                mode === 'login'
                  ? 'border-champagne-600 text-forest-950'
                  : 'border-transparent text-forest-900/55 hover:text-forest-950'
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
              className={`flex-1 min-h-[44px] py-3 text-xs font-semibold uppercase tracking-[0.14em] border-b-2 -mb-px transition-colors ${
                mode === 'register'
                  ? 'border-champagne-600 text-forest-950'
                  : 'border-transparent text-forest-900/55 hover:text-forest-950'
              }`}
            >
              Đăng ký mới
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 pb-safe space-y-4">
            {(localError || serverError) && (
              <div className="p-3.5 rounded-sm bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircleIcon size={15} className="shrink-0 mt-0.5 text-rose-600" />
                <span>{localError || serverError}</span>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Quân"
                  className="w-full rounded-sm border border-champagne-500/45 bg-white px-3.5 py-2.5 text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                Số điện thoại *
              </label>
              <div className="relative">
                <PhoneIcon
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0909123456"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-sm border border-champagne-500/45 bg-white font-mono text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                  Email nhận hóa đơn (tùy chọn)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full rounded-sm border border-champagne-500/45 bg-white px-3.5 py-2.5 text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                Mật khẩu *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-sm border border-champagne-500/45 bg-white px-3.5 py-2.5 text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                  Xác nhận mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full rounded-sm border border-champagne-500/45 bg-white px-3.5 py-2.5 text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] py-3 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 mt-2 shadow-gold-glow"
            >
              {isPending ? <SpinnerIcon size={15} /> : <CheckIcon size={15} />}
              {mode === 'login' ? 'Đăng nhập thành viên' : 'Tạo tài khoản thành viên'}
            </button>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
