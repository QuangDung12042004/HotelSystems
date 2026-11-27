import React, { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { getRoleBadgeStyle } from '../../store/authSlice';
import { openRegisterStaffModal } from '../../store/uiSlice';
import {
  useStaffUsersQuery,
  useToggleUserStatusMutation,
} from './api/staffQueries';
import { formatDateVi, getInitials } from '../../utils/format';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  UserPlusIcon,
  UsersIcon,
} from '../../components/Icons';

export const StaffWorkspaceView: React.FC = () => {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);

  const [keyword, setKeyword] = useState('');
  const usersQuery = useStaffUsersQuery();
  const toggleStatusMutation = useToggleUserStatusMutation();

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
              Quản lý tài khoản, vai trò RBAC và khóa/mở quyền truy cập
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
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
