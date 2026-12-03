import React, { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { getRoleBadgeStyle } from '../../store/authSlice';
import { openRegisterStaffModal } from '../../store/uiSlice';
import {
  useEmailStatusQuery,
  useResetUserPasswordMutation,
  useSendTestEmailMutation,
  useStaffUsersQuery,
  useToggleUserStatusMutation,
  useUpdateUserRoleMutation,
} from './api/staffQueries';
import { StaffUserItem } from './types/staff.types';
import { formatDateVi, getInitials } from '../../utils/format';
import { ModalPortal } from '../../components/ModalPortal';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  KeyIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  UserPlusIcon,
  UsersIcon,
} from '../../components/Icons';

const AVAILABLE_ROLES = ['Admin', 'Manager', 'Receptionist', 'Cashier'];

export const StaffWorkspaceView: React.FC = () => {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);

  const [keyword, setKeyword] = useState('');
  const [resetTarget, setResetTarget] = useState<StaffUserItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [testEmailAddress, setTestEmailAddress] = useState('');

  const usersQuery = useStaffUsersQuery();
  const toggleStatusMutation = useToggleUserStatusMutation();
  const resetPasswordMutation = useResetUserPasswordMutation();
  const updateRoleMutation = useUpdateUserRoleMutation();
  const emailStatusQuery = useEmailStatusQuery();
  const sendTestEmailMutation = useSendTestEmailMutation();

  const filteredUsers = useMemo(() => {
    const users = usersQuery.data ?? [];
    const kw = keyword.trim().toLowerCase();
    if (!kw) return users;
    return users.filter(
      (u) =>
        u.userName.toLowerCase().includes(kw) ||
        u.fullName.toLowerCase().includes(kw) ||
        u.role.toLowerCase().includes(kw)
    );
  }, [usersQuery.data, keyword]);

  const handleConfirmResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) return;

    resetPasswordMutation.mutate(
      {
        userId: resetTarget.id,
        userName: resetTarget.userName,
        newPassword,
      },
      {
        onSuccess: () => {
          setResetTarget(null);
          setNewPassword('');
        },
      }
    );
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Toolbar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-obsidian-950 text-champagne-400 flex items-center justify-center shrink-0">
            <UsersIcon size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-obsidian-900">
              Danh sách nhân sự hệ thống
            </h2>
            <p className="text-xs text-slate-500">
              Quản lý tài khoản, đổi vai trò RBAC, đặt lại mật khẩu và khóa/mở quyền truy cập
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <SearchIcon
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm tên, username, vai trò..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
            />
          </div>

          <button
            type="button"
            onClick={() => usersQuery.refetch()}
            className="p-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-100 text-slate-600 transition"
            title="Làm mới"
          >
            <RefreshIcon size={15} className={usersQuery.isFetching ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => dispatch(openRegisterStaffModal())}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold shadow-soft transition"
          >
            <UserPlusIcon size={14} className="text-champagne-400" />
            Thêm nhân viên
          </button>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        {usersQuery.isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Đang tải danh sách nhân sự...
          </div>
        ) : usersQuery.isError ? (
          <div className="p-8 text-center text-xs text-rose-600 flex items-center justify-center gap-2">
            <AlertCircleIcon size={16} />
            {(usersQuery.error as Error).message}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Không tìm thấy nhân viên phù hợp.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5 font-semibold">Nhân viên</th>
                  <th className="py-3.5 px-4 font-semibold">Tài khoản</th>
                  <th className="py-3.5 px-4 font-semibold">Vai trò</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng thái</th>
                  <th className="py-3.5 px-4 font-semibold">Ngày tạo</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {filteredUsers.map((staff) => {
                  const badge = getRoleBadgeStyle(staff.role);
                  const isSelf = staff.id === currentUser?.userId;
                  return (
                    <tr key={staff.id} className="hover:bg-ivory-50/70 transition">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-obsidian-900 text-champagne-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                            {getInitials(staff.fullName)}
                          </div>
                          <div>
                            <div className="font-bold text-obsidian-900">
                              {staff.fullName}
                              {isSelf && (
                                <span className="ml-1.5 text-[10px] font-semibold text-champagne-600">
                                  (Bạn)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                        @{staff.userName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isSelf ? (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        ) : (
                          <select
                            aria-label={`Vai trò của ${staff.userName}`}
                            value={staff.role}
                            disabled={updateRoleMutation.isPending}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              if (
                                nextRole !== staff.role &&
                                window.confirm(
                                  `Đổi vai trò của @${staff.userName} từ ${staff.role} sang ${nextRole}?`
                                )
                              ) {
                                updateRoleMutation.mutate({
                                  userId: staff.id,
                                  userName: staff.userName,
                                  role: nextRole,
                                });
                              }
                            }}
                            className="rounded-lg border border-ivory-300 bg-white px-2.5 py-1 text-xs font-semibold text-obsidian-900 outline-none focus:border-obsidian-900"
                          >
                            {AVAILABLE_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {staff.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircleIcon size={12} />
                            Đang hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 ring-1 ring-rose-200">
                            Đã khóa
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateVi(staff.createdAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(staff);
                              setNewPassword('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ivory-300 bg-white hover:bg-ivory-100 text-obsidian-900 text-xs font-semibold transition"
                          >
                            <KeyIcon size={12} />
                            Reset MK
                          </button>
                          <button
                            type="button"
                            disabled={toggleStatusMutation.isPending || (isSelf && staff.isActive)}
                            onClick={() =>
                              toggleStatusMutation.mutate({
                                userId: staff.id,
                                userName: staff.userName,
                                isActive: !staff.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                              staff.isActive
                                ? 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            <ShieldIcon size={12} />
                            {staff.isActive ? 'Khóa tài khoản' : 'Kích hoạt'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Automatic Email (SMTP) Monitor & Test Panel */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-obsidian-900">
                Hệ thống Email tự động (SMTP)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ring-1 ${
                  emailStatusQuery.data?.isSmtpConfigured
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-amber-200'
                }`}
              >
                {emailStatusQuery.data?.isSmtpConfigured
                  ? `SMTP Live (${emailStatusQuery.data.smtpHost})`
                  : 'Chế độ Preview (chưa cấu hình SMTP)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động gửi email xác nhận đặt phòng, hủy/no-show và hóa đơn Check-out từ{' '}
              <span className="font-mono text-obsidian-800">
                {emailStatusQuery.data?.fromAddress ?? 'no-reply@asagrand.id.vn'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => emailStatusQuery.refetch()}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-ivory-200 hover:bg-ivory-50 text-xs font-semibold text-obsidian-900 transition"
          >
            <RefreshIcon
              size={13}
              className={emailStatusQuery.isFetching ? 'animate-spin' : ''}
            />
            Làm mới log
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = testEmailAddress.trim();
            if (!target) return;
            sendTestEmailMutation.mutate(target);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="email"
            required
            value={testEmailAddress}
            onChange={(e) => setTestEmailAddress(e.target.value)}
            placeholder="Nhập email để gửi thử kiểm tra SMTP (VD: ban@gmail.com)..."
            className="flex-1 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 px-3.5 py-2 text-xs outline-none transition"
          />
          <button
            type="submit"
            disabled={sendTestEmailMutation.isPending}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-champagne-200 text-xs font-semibold transition disabled:opacity-60"
          >
            {sendTestEmailMutation.isPending ? (
              <SpinnerIcon size={13} />
            ) : (
              <CheckIcon size={13} />
            )}
            Gửi Email thử
          </button>
        </form>

        {(emailStatusQuery.data?.recentEmails?.length ?? 0) > 0 ? (
          <div className="divide-y divide-ivory-100 rounded-xl border border-ivory-200 bg-ivory-50/40">
            {emailStatusQuery.data!.recentEmails.slice(0, 6).map((mail, idx) => (
              <div
                key={`${mail.timestampUtc}-${idx}`}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-obsidian-900 truncate">{mail.subject}</div>
                  <div className="text-[11px] text-slate-500">
                    Tới: <span className="font-mono">{mail.toEmail}</span>
                    {mail.error ? ` · ${mail.error}` : ''}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    mail.status === 'Sent'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : mail.status === 'Failed'
                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200'
                  }`}
                >
                  {mail.status === 'Sent' ? (
                    <CheckCircleIcon size={11} />
                  ) : (
                    <AlertCircleIcon size={11} />
                  )}
                  {mail.status}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Chưa có email nào được đưa vào hàng đợi trong phiên chạy này.
          </p>
        )}
      </div>

      {/* Reset Password Modal */}
      {resetTarget && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-md overflow-hidden animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KeyIcon size={17} className="text-champagne-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    Đặt lại mật khẩu — @{resetTarget.userName}
                  </h3>
                  <p className="text-[11px] text-slate-400">{resetTarget.fullName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmResetPassword} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Mật khẩu mới (tối thiểu 6 ký tự) *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu tạm cho nhân viên..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {resetPasswordMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <CheckIcon size={14} />
                  )}
                  Xác nhận đặt lại
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
