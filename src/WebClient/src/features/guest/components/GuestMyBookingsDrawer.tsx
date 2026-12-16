import React, { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeMyBookingsDrawer,
  openGuestAuthModal,
  removeGuestBookingReceipt,
} from '../../../store/guestSlice';
import { ModalPortal } from '../../../components/ModalPortal';
import { RoyalSanctuaryCrest } from '../../../components/ForestAtmosphere';
import {
  buildSavedReceiptLookupPrefill,
  lookupPublicBooking,
  PublicBookingLookupResult,
  useCancelPublicBookingMutation,
  useChangeGuestPasswordMutation,
  useMyGuestAccountBookingsQuery,
} from '../api/guestQueries';
import { GuestBookingReceipt } from '../types/guest.types';
import {
  canGuestSelfCancel,
  formatDateVi,
  formatHoldCountdown,
  formatVnd,
  HoldCountdownState,
} from '../../../utils/format';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BookmarkIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  SearchIcon,
  SpinnerIcon,
  StarIcon,
  TrashIcon,
  UsersIcon,
} from '../../../components/Icons';

const STATUS_BADGE_MAP: Record<number, { label: string; textClass: string }> = {
  1: { label: 'Chờ xác nhận', textClass: 'text-amber-700' },
  2: { label: 'Đã xác nhận', textClass: 'text-emerald-700' },
  3: { label: 'Đang lưu trú', textClass: 'text-sky-700' },
  4: { label: 'Đã trả phòng', textClass: 'text-forest-900/60' },
  5: { label: 'Đã hủy', textClass: 'text-rose-700' },
  6: { label: 'Không đến (No-show)', textClass: 'text-orange-700' },
};

const COUNTDOWN_STYLE_MAP: Record<
  Exclude<HoldCountdownState, 'unknown'>,
  { containerClass: string; badgeClass: string; heading: string }
> = {
  active: {
    containerClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeClass: 'bg-white text-emerald-700 border-emerald-300',
    heading: 'Thời gian giữ phòng',
  },
  warning: {
    containerClass: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeClass: 'bg-white text-amber-700 border-amber-300',
    heading: 'Sắp hết hạn giữ phòng',
  },
  expired: {
    containerClass: 'bg-rose-50 border-rose-200 text-rose-900',
    badgeClass: 'bg-white text-rose-700 border-rose-300',
    heading: 'Hết thời hạn giữ phòng',
  },
};

const formatDeadlineClockVi = (iso?: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).format(date);
};

export const GuestMyBookingsDrawer: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isMyBookingsOpen, myBookings, guestAccount } = useAppSelector((state) => state.guest);
  const cancelMutation = useCancelPublicBookingMutation();
  const changePasswordMutation = useChangeGuestPasswordMutation(guestAccount?.accessToken);
  const accountBookingsQuery = useMyGuestAccountBookingsQuery(guestAccount?.accessToken);

  const [activeTab, setActiveTab] = useState<'account' | 'saved' | 'lookup'>(() =>
    guestAccount ? 'account' : 'saved'
  );
  const [lookupCode, setLookupCode] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [verifiedCredentials, setVerifiedCredentials] = useState<{
    code: string;
    phone: string;
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<PublicBookingLookupResult | null>(null);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isPasswordPanelOpen, setIsPasswordPanelOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordFormError, setPasswordFormError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  useEffect(() => {
    if (guestAccount && activeTab === 'saved' && myBookings.length === 0) {
      setActiveTab('account');
    }
  }, [guestAccount, activeTab, myBookings.length]);

  const isEligibleForHoldDisplay = Boolean(
    lookupResult && canGuestSelfCancel(lookupResult.status)
  );

  useEffect(() => {
    if (!isMyBookingsOpen || !isEligibleForHoldDisplay) return;
    setNowTick(new Date());
    const intervalId = window.setInterval(() => {
      setNowTick(new Date());
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [isMyBookingsOpen, isEligibleForHoldDisplay]);

  const executeLookup = useCallback(async (code: string, phone: string) => {
    const trimmedCode = code.trim();
    const trimmedPhone = phone.trim();

    setLookupError(null);
    setCancelError(null);
    setIsConfirmingCancel(false);
    setLookupResult(null);
    setVerifiedCredentials(null);

    if (!trimmedCode || !trimmedPhone) {
      setLookupError('Vui lòng nhập đầy đủ mã đặt phòng và số điện thoại đã đăng ký.');
      return;
    }

    setIsSearching(true);
    try {
      const result = await lookupPublicBooking(trimmedCode, trimmedPhone);
      setLookupResult(result);
      setVerifiedCredentials({
        code: result.bookingCode || trimmedCode,
        phone: trimmedPhone,
      });
      setNowTick(new Date());
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Không tìm thấy đơn đặt phòng phù hợp.'
      );
    } finally {
      setIsSearching(false);
    }
  }, []);

  if (!isMyBookingsOpen) return null;

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeLookup(lookupCode, lookupPhone);
  };

  const handleOpenSavedReceiptInLookup = (receipt: GuestBookingReceipt) => {
    const prefill = buildSavedReceiptLookupPrefill(receipt);
    setActiveTab(prefill.activeTab);
    setLookupCode(prefill.code);
    setLookupPhone(prefill.phone);
    setLookupError(null);
    setCancelError(null);
    setIsConfirmingCancel(false);
    setLookupResult(null);
    setVerifiedCredentials(null);

    if (prefill.autoLookup) {
      void executeLookup(prefill.code, prefill.phone);
    }
  };

  const handleConfirmCancel = async () => {
    if (!lookupResult || cancelMutation.isPending) return;
    const codeToCancel =
      verifiedCredentials?.code || lookupResult.bookingCode || lookupCode.trim();
    const phoneToCancel = verifiedCredentials?.phone || lookupPhone.trim();

    setCancelError(null);
    try {
      const updated = await cancelMutation.mutateAsync({
        code: codeToCancel,
        phone: phoneToCancel,
      });
      setLookupResult(updated);
      setIsConfirmingCancel(false);
    } catch (err) {
      setCancelError(
        err instanceof Error
          ? err.message
          : 'Không thể hủy đặt phòng vào lúc này. Vui lòng thử lại hoặc liên hệ lễ tân.'
      );
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFormError(null);

    if (!currentPassword.trim()) {
      setPasswordFormError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setPasswordFormError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFormError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordFormError('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setIsPasswordPanelOpen(false);
    } catch (err) {
      setPasswordFormError(
        err instanceof Error ? err.message : 'Không thể đổi mật khẩu. Vui lòng thử lại.'
      );
    }
  };

  const statusMeta = lookupResult
    ? STATUS_BADGE_MAP[lookupResult.status] ?? {
        label: lookupResult.statusName,
        textClass: 'text-forest-950',
      }
    : null;

  const holdCountdown =
    lookupResult && isEligibleForHoldDisplay
      ? formatHoldCountdown(lookupResult.checkInDeadlineUtc, nowTick)
      : null;

  const holdStyle =
    holdCountdown && holdCountdown.state !== 'unknown'
      ? COUNTDOWN_STYLE_MAP[holdCountdown.state]
      : null;

  const accountBookings = accountBookingsQuery.data ?? [];

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[80] bg-[#06120D]/75 backdrop-blur-sm flex justify-end"
        onClick={() => dispatch(closeMyBookingsDrawer())}
      >
        <div
          className="w-full sm:max-w-md bg-[#FAF6EE] text-forest-950 border-l border-champagne-500/40 h-full shadow-2xl flex flex-col animate-slide-in-right"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Royal Emerald Header */}
          <div className="px-5 sm:px-6 py-4 sm:py-5 pt-safe bg-[#091A13] border-b border-champagne-400/30 text-ivory-50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <RoyalSanctuaryCrest size="sm" className="text-champagne-300" />
              <div>
                <h2 className="font-display text-lg font-medium leading-tight text-ivory-50">
                  Đơn đặt phòng của tôi
                </h2>
                <p className="text-xs text-champagne-300 mt-0.5">
                  Theo dõi lịch lưu trú &amp; trạng thái đặt cọc
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dispatch(closeMyBookingsDrawer())}
              aria-label="Đóng"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm text-ivory-200/75 hover:text-ivory-50 hover:bg-forest-800 transition"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-5 sm:px-6 pt-1 border-b border-champagne-500/30 flex gap-5 bg-[#F2ECE0] overflow-x-auto no-scrollbar">
            {guestAccount && (
              <button
                type="button"
                onClick={() => setActiveTab('account')}
                className={`min-h-[44px] py-3 text-xs font-semibold uppercase tracking-[0.1em] border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'account'
                    ? 'border-champagne-600 text-forest-950'
                    : 'border-transparent text-forest-900/55 hover:text-forest-950'
                }`}
              >
                Tài khoản ({accountBookings.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`min-h-[44px] py-3 text-xs font-semibold uppercase tracking-[0.1em] border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'saved'
                  ? 'border-champagne-600 text-forest-950'
                  : 'border-transparent text-forest-900/55 hover:text-forest-950'
              }`}
            >
              Đã lưu ({myBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lookup')}
              className={`min-h-[44px] py-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'lookup'
                  ? 'border-champagne-600 text-forest-950'
                  : 'border-transparent text-forest-900/55 hover:text-forest-950'
              }`}
            >
              <SearchIcon size={12} />
              Tra cứu
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-safe space-y-4">
            {activeTab === 'account' ? (
              !guestAccount ? (
                <div className="rounded-md border border-dashed border-champagne-500/45 bg-white/75 p-8 text-center space-y-3 my-6">
                  <UsersIcon size={24} className="mx-auto text-champagne-700" />
                  <p className="font-display text-base font-medium text-forest-950">
                    Đăng nhập để đồng bộ lịch sử lưu trú
                  </p>
                  <button
                    type="button"
                    onClick={() => dispatch(openGuestAuthModal())}
                    className="px-5 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.12em] transition shadow-gold-glow"
                  >
                    Đăng nhập thành viên
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-sm bg-champagne-100/80 border border-champagne-400/60 px-4 py-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-forest-950">
                        {guestAccount.isVip && <StarIcon size={13} className="text-champagne-700" />}
                        <span>{guestAccount.fullName}</span>
                        {guestAccount.isVip && (
                          <span className="text-[11px] text-champagne-700 font-semibold">
                            · VIP
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-forest-900/75">{guestAccount.phone}</span>
                    </div>
                    {guestAccount.isVip && (
                      <p className="text-[11px] text-forest-900/75">
                        Đặc quyền VIP: Giảm 10% tiền phòng khi đặt &amp; giữ phòng 6 giờ.
                      </p>
                    )}

                    <div className="pt-2 border-t border-champagne-400/40 flex items-center justify-between">
                      <span className="text-[11px] text-forest-900/65">Bảo mật tài khoản</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordFormError(null);
                          setIsPasswordPanelOpen((prev) => !prev);
                        }}
                        className="text-[11px] font-semibold text-forest-950 underline underline-offset-4 hover:text-champagne-700 transition"
                      >
                        {isPasswordPanelOpen ? 'Đóng biểu mẫu' : 'Đổi mật khẩu'}
                      </button>
                    </div>

                    {isPasswordPanelOpen && (
                      <form
                        onSubmit={(e) => void handleChangePasswordSubmit(e)}
                        className="pt-2.5 border-t border-champagne-400/40 space-y-2.5"
                      >
                        <input
                          type="password"
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Mật khẩu hiện tại"
                          className="w-full min-h-[44px] px-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-base sm:text-xs text-forest-950 placeholder:text-forest-900/45 outline-none focus:border-forest-800 transition"
                        />
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                          className="w-full min-h-[44px] px-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-base sm:text-xs text-forest-950 placeholder:text-forest-900/45 outline-none focus:border-forest-800 transition"
                        />
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Nhập lại mật khẩu mới"
                          className="w-full min-h-[44px] px-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-base sm:text-xs text-forest-950 placeholder:text-forest-900/45 outline-none focus:border-forest-800 transition"
                        />
                        {passwordFormError && (
                          <div className="rounded-sm border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 font-medium">
                            {passwordFormError}
                          </div>
                        )}
                        <button
                          type="submit"
                          disabled={changePasswordMutation.isPending}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-sm bg-[#091A13] hover:bg-forest-800 disabled:opacity-60 text-champagne-200 text-xs font-semibold uppercase tracking-[0.1em] transition"
                        >
                          {changePasswordMutation.isPending && <SpinnerIcon size={13} />}
                          {changePasswordMutation.isPending ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                        </button>
                      </form>
                    )}
                  </div>

                  {accountBookingsQuery.isLoading ? (
                    <div className="p-8 text-center text-xs text-forest-900/65">
                      Đang đồng bộ đơn đặt phòng từ tài khoản {guestAccount.phone}...
                    </div>
                  ) : accountBookings.length === 0 ? (
                    <div className="rounded-md border border-dashed border-champagne-500/45 bg-white/75 p-8 text-center space-y-2">
                      <BookmarkIcon size={24} className="mx-auto text-champagne-700" />
                      <p className="font-display text-base font-medium text-forest-950">
                        Tài khoản {guestAccount.fullName} chưa có đơn nào
                      </p>
                      <p className="text-xs text-forest-900/65 leading-relaxed">
                        Khi bạn đặt phòng bằng SĐT {guestAccount.phone}, mọi đơn sẽ hiển thị tại đây.
                      </p>
                    </div>
                  ) : (
                    accountBookings.map((b) => {
                    const st = STATUS_BADGE_MAP[b.status] ?? {
                      label: b.statusName,
                      textClass: 'text-forest-950',
                    };
                    return (
                      <div
                        key={b.id}
                        className="rounded-md border border-champagne-500/35 bg-white shadow-soft p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-champagne-500/25">
                          <div>
                            <div className={`text-[11px] font-semibold mb-0.5 ${st.textClass}`}>
                              {st.label}
                            </div>
                            <h3 className="font-display text-sm font-semibold text-forest-950">
                              P.{b.roomNumber} — {b.roomTypeName}
                            </h3>
                          </div>
                          <span className="font-mono text-[10px] font-semibold text-forest-950 bg-[#F2ECE0] border border-champagne-500/35 px-2 py-0.5 rounded-sm">
                            {b.bookingCode}
                          </span>
                        </div>

                        <div className="flex justify-between text-forest-900/65">
                          <span>Nhận → Trả</span>
                          <strong className="text-forest-950 tabular-nums">
                            {formatDateVi(b.checkInDate)} → {formatDateVi(b.checkOutDate)}
                          </strong>
                        </div>
                        <div className="flex justify-between text-forest-900/65">
                          <span>Tổng tiền / Đã cọc</span>
                          <span className="font-mono font-bold text-forest-950 tabular-nums">
                            {formatVnd(b.totalAmount)} ·{' '}
                            <span className="text-emerald-700">{formatVnd(b.paidAmount)}</span>
                          </span>
                        </div>

                        <div className="pt-2.5 border-t border-champagne-500/25 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('lookup');
                              setLookupCode(b.bookingCode);
                              setLookupPhone(guestAccount.phone);
                              void executeLookup(b.bookingCode, guestAccount.phone);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 text-[11px] font-semibold uppercase tracking-[0.08em] transition"
                          >
                            {b.balanceDue > 0 && canGuestSelfCancel(b.status)
                              ? 'Chi tiết & Hủy đơn'
                              : 'Xem chi tiết'}
                            <ArrowRightIcon size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                  )}
                </div>
              )
            ) : activeTab === 'saved' ? (
              myBookings.length === 0 ? (
                <div className="rounded-md border border-dashed border-champagne-500/45 bg-white/75 p-10 text-center space-y-2.5 my-8">
                  <BookmarkIcon size={24} className="mx-auto text-champagne-700" />
                  <p className="font-display text-base font-medium text-forest-950">
                    Bạn chưa có đơn đặt phòng nào
                  </p>
                  <p className="text-xs text-forest-900/65 leading-relaxed">
                    Khi bạn đặt phòng trên website ASA Grand, phiếu xác nhận sẽ tự động lưu tại đây để tiện đối chiếu và đặt cọc VietQR.
                  </p>
                </div>
              ) : (
                myBookings.map((item) => (
                  <div
                    key={item.bookingId}
                    className="rounded-md border border-champagne-500/35 bg-white shadow-soft p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-champagne-500/25">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-0.5">
                          <CheckCircleIcon size={12} />
                          {item.syncedToServer ? 'Đã xác nhận hệ thống' : 'Phiếu lưu tạm'}
                        </div>
                        <h3 className="font-display text-sm font-semibold text-forest-950">
                          P.{item.roomNumber} — {item.roomTypeName}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => dispatch(removeGuestBookingReceipt(item.bookingId))}
                        title="Xóa khỏi lịch sử trình duyệt"
                        aria-label={`Xóa phiếu ${item.bookingId} khỏi lịch sử trình duyệt`}
                        className="p-1.5 rounded-sm text-forest-900/45 hover:text-rose-600 hover:bg-rose-50 transition"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs text-forest-900/70">
                      <div className="flex items-center justify-between">
                        <span>Khách hàng</span>
                        <strong className="text-forest-950">{item.guestName}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>SĐT</span>
                        <span className="font-mono text-forest-950">{item.guestPhone}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1">
                          <CalendarIcon size={12} /> Lịch lưu trú
                        </span>
                        <span className="font-semibold text-forest-950 tabular-nums">
                          {formatDateVi(item.checkInDate)} → {formatDateVi(item.checkOutDate)} (
                          {item.nights} đêm)
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-champagne-500/25">
                        <span className="font-semibold text-forest-950">Tổng dự kiến</span>
                        <span className="font-mono font-bold text-champagne-700 tabular-nums">
                          {formatVnd(item.totalAmount)}
                        </span>
                      </div>
                      {(item.paidAmount ?? 0) > 0 && (
                        <div className="flex items-center justify-between text-emerald-700 font-semibold">
                          <span>Đã đặt cọc</span>
                          <span className="font-mono tabular-nums">
                            {formatVnd(item.paidAmount ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-champagne-500/25">
                      <div className="font-mono text-[10px] text-forest-900/55 truncate">
                        Mã: {item.bookingCode || item.bookingId}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenSavedReceiptInLookup(item)}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-champagne-500/45 bg-[#FAF6EE] hover:border-forest-900 text-[11px] font-semibold text-forest-950 transition"
                      >
                        Tra cứu &amp; quản lý
                        <ArrowRightIcon size={11} />
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : (
              <div className="space-y-4">
                <form
                  onSubmit={handleLookupSubmit}
                  className="rounded-md border border-champagne-500/35 bg-[#F2ECE0] p-4 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1">
                      Mã đặt phòng hoặc Booking ID
                    </label>
                    <input
                      type="text"
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      placeholder="VD: BK-20261202-... hoặc UUID"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white font-mono text-base sm:text-xs text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-forest-900/80 mb-1">
                      Số điện thoại đã đặt
                    </label>
                    <input
                      type="tel"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="VD: 0901234567"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white font-mono text-base sm:text-xs text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSearching}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 py-2.5 rounded-sm bg-[#091A13] hover:bg-forest-800 disabled:opacity-60 text-champagne-200 text-xs font-semibold uppercase tracking-[0.12em] transition-colors"
                  >
                    {isSearching ? <SpinnerIcon size={13} /> : <SearchIcon size={13} />}
                    {isSearching ? 'Đang tra cứu hệ thống...' : 'Tra cứu đơn đặt phòng'}
                  </button>
                </form>

                {lookupError && (
                  <div className="rounded-sm border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 font-medium">
                    {lookupError}
                  </div>
                )}

                {lookupResult && statusMeta && (
                  <div className="rounded-md border border-champagne-500/35 bg-white shadow-soft p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-champagne-500/25">
                      <div>
                        <span className={`block text-[11px] font-semibold mb-0.5 ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                        <h3 className="font-display text-base font-semibold text-forest-950">
                          P.{lookupResult.roomNumber} — {lookupResult.roomTypeName}
                        </h3>
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-forest-950 bg-[#F2ECE0] border border-champagne-500/35 px-2 py-1 rounded-sm">
                        {lookupResult.bookingCode}
                      </span>
                    </div>

                    {holdCountdown && holdStyle && (
                      <div className={`rounded-sm border p-3 space-y-1.5 ${holdStyle.containerClass}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                            <ClockIcon size={13} />
                            {holdStyle.heading}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-sm border tabular-nums ${holdStyle.badgeClass}`}
                          >
                            {holdCountdown.label}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-85">
                          Hạn giữ phòng đến{' '}
                          <span className="font-mono font-semibold">
                            {formatDeadlineClockVi(lookupResult.checkInDeadlineUtc)}
                          </span>
                          {lookupResult.holdExtensionMinutes > 0 && (
                            <span className="ml-1 font-semibold">
                              (đã gia hạn +{lookupResult.holdExtensionMinutes} phút)
                            </span>
                          )}
                        </p>
                      </div>
                    )}

                    <div className="space-y-1.5 text-xs text-forest-900/70">
                      <div className="flex items-center justify-between">
                        <span>Khách hàng</span>
                        <strong className="text-forest-950">{lookupResult.guestName}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>SĐT đăng ký</span>
                        <span className="font-mono text-forest-950">
                          {lookupResult.maskedPhone}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Nhận → Trả phòng</span>
                        <span className="font-semibold text-forest-950 tabular-nums">
                          {formatDateVi(lookupResult.checkInDate)} →{' '}
                          {formatDateVi(lookupResult.checkOutDate)}
                        </span>
                      </div>
                      {lookupResult.posCharges > 0 && (
                        <div className="flex items-center justify-between">
                          <span>Dịch vụ nhà hàng (POS)</span>
                          <span className="font-mono font-semibold text-forest-950 tabular-nums">
                            {formatVnd(lookupResult.posCharges)}
                          </span>
                        </div>
                      )}
                      {lookupResult.holdNote && (
                        <div className="rounded-sm bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                          Ghi chú lễ tân: {lookupResult.holdNote}
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-2.5 border-t border-champagne-500/25">
                        <span className="font-semibold text-forest-950">Tổng chi phí</span>
                        <span className="font-mono font-bold text-forest-950 tabular-nums">
                          {formatVnd(lookupResult.totalAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-emerald-700 font-semibold">
                        <span>Đã đặt cọc / thanh toán</span>
                        <span className="font-mono tabular-nums">
                          {formatVnd(lookupResult.paidAmount ?? 0)}
                        </span>
                      </div>
                      {(lookupResult.pendingDepositAmount ?? 0) > 0 && (
                        <div className="flex items-center justify-between text-amber-700 font-semibold">
                          <span>Đặt cọc chờ lễ tân đối soát</span>
                          <span className="font-mono tabular-nums">
                            {formatVnd(lookupResult.pendingDepositAmount ?? 0)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-forest-950">Còn lại</span>
                        <span className="font-mono font-bold text-champagne-700 tabular-nums">
                          {formatVnd(
                            lookupResult.balanceDue ??
                              Math.max(0, lookupResult.totalAmount - (lookupResult.paidAmount ?? 0))
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Self-Service Cancellation */}
                    {canGuestSelfCancel(lookupResult.status) &&
                    ((lookupResult.paidAmount ?? 0) > 0 ||
                      (lookupResult.pendingDepositAmount ?? 0) > 0) ? (
                      <div className="pt-2.5 border-t border-champagne-500/25">
                        <div className="rounded-sm border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                          Đơn đã có khoản đặt cọc hoặc giao dịch đang chờ xác minh — không thể tự hủy trực tuyến. Vui lòng liên hệ lễ tân để được hỗ trợ hoàn cọc.
                        </div>
                      </div>
                    ) : (
                      canGuestSelfCancel(lookupResult.status) && (
                        <div className="pt-2.5 border-t border-champagne-500/25 space-y-2.5">
                          {!isConfirmingCancel ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelError(null);
                                setIsConfirmingCancel(true);
                              }}
                              className="w-full py-2.5 px-3 rounded-sm border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold uppercase tracking-[0.1em] transition"
                            >
                              Hủy đặt phòng
                            </button>
                          ) : (
                            <div className="rounded-sm border border-rose-200 bg-rose-50 p-3.5 space-y-3">
                              <div className="flex items-start gap-2 text-rose-900">
                                <AlertCircleIcon
                                  size={16}
                                  className="shrink-0 mt-0.5 text-rose-600"
                                />
                                <div className="space-y-1 text-xs">
                                  <p className="font-bold">Xác nhận hủy đặt phòng?</p>
                                  <p className="text-[11px] text-rose-800 leading-relaxed">
                                    Bạn sắp hủy đơn{' '}
                                    <span className="font-mono font-bold">
                                      {lookupResult.bookingCode}
                                    </span>{' '}
                                    tại phòng{' '}
                                    <span className="font-bold">P.{lookupResult.roomNumber}</span>.
                                  </p>
                                </div>
                              </div>

                              {cancelError && (
                                <div className="rounded-sm border border-rose-300 bg-white px-3 py-2 text-[11px] text-rose-700 font-medium">
                                  {cancelError}
                                </div>
                              )}

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={cancelMutation.isPending}
                                  onClick={() => {
                                    setIsConfirmingCancel(false);
                                    setCancelError(null);
                                  }}
                                  className="flex-1 py-2 px-3 rounded-sm bg-white border border-champagne-500/45 hover:border-forest-900 disabled:opacity-60 text-forest-950 text-xs font-semibold transition"
                                >
                                  Giữ lại đơn
                                </button>
                                <button
                                  type="button"
                                  disabled={cancelMutation.isPending}
                                  onClick={() => void handleConfirmCancel()}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-sm bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold transition"
                                >
                                  {cancelMutation.isPending && <SpinnerIcon size={13} />}
                                  {cancelMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
