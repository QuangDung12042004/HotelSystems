import React, { useState } from 'react';
import { useAuditLogsQuery } from './api/auditQueries';
import { RefreshIcon, SearchIcon, ShieldIcon } from '../../components/Icons';

const ACTION_OPTIONS = [
  { value: '', label: 'Tất cả thao tác' },
  { value: 'PaymentVerified', label: 'Xác minh cọc thủ công' },
  { value: 'VietQrWebhookAutoVerified', label: 'VietQR Webhook tự duyệt' },
  { value: 'PaymentRejected', label: 'Từ chối giao dịch cọc' },
  { value: 'FolioDiscountApplied', label: 'Giảm giá / Điều chỉnh âm Folio' },
  { value: 'UnpaidCheckOutAllowed', label: 'Check-out công nợ' },
  { value: 'BookingCancelled', label: 'Hủy đơn đặt phòng' },
  { value: 'RoomPriceChanged', label: 'Đổi giá phòng' },
  { value: 'PromoCodeCreated', label: 'Tạo mã giảm giá' },
  { value: 'PromoCodeToggled', label: 'Bật/tắt mã giảm giá' },
  { value: 'UserActivated', label: 'Mở khóa tài khoản NV' },
  { value: 'UserDeactivated', label: 'Khóa tài khoản NV' },
  { value: 'UserRoleChanged', label: 'Đổi vai trò NV' },
  { value: 'UserPasswordReset', label: 'Đặt lại mật khẩu NV' },
];

const getActionBadgeClass = (action: string): string => {
  if (action.includes('Verified')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (action.includes('Rejected') || action.includes('Cancelled') || action.includes('Deactivated')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (action.includes('Discount') || action.includes('Unpaid') || action.includes('Price')) {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const formatDateTimeVn = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
};

export const AuditLogsWorkspaceView: React.FC = () => {
  const [actionFilter, setActionFilter] = useState('');
  const [keyword, setKeyword] = useState('');

  const { data: logs = [], isLoading, isFetching, refetch } = useAuditLogsQuery(
    actionFilter,
    keyword,
    120
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-champagne-600">
            Kiểm soát nội bộ &amp; Chống thất thoát
          </span>
          <h1 className="font-display text-2xl font-bold text-obsidian-900 mt-1">
            Nhật ký kiểm toán (Audit Log)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ghi nhận bất biến mọi thao tác nhạy cảm: duyệt/từ chối cọc, giảm giá Folio, Check-out công nợ, đổi giá phòng &amp; phân quyền nhân sự.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-ivory-200 text-xs font-bold text-obsidian-900 hover:bg-ivory-50 shadow-soft transition self-start sm:self-auto"
        >
          <RefreshIcon size={14} className={isFetching ? 'animate-spin' : ''} />
          Làm mới
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <SearchIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo mã đơn BK-..., nhân viên, số phòng hoặc nội dung..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none text-xs"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-ivory-200 bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none text-xs font-semibold text-obsidian-900 min-w-[230px]"
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Audit Table */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">Đang tải nhật ký kiểm toán...</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-ivory-100 text-slate-400 flex items-center justify-center mx-auto">
              <ShieldIcon size={22} />
            </div>
            <p className="text-sm font-bold text-obsidian-900">Chưa có bản ghi kiểm toán nào</p>
            <p className="text-xs text-slate-500">
              Khi có thao tác giảm giá, duyệt cọc, đổi giá phòng hoặc khóa tài khoản, hệ thống sẽ tự động lưu tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-ivory-50/80 border-b border-ivory-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Người thực hiện</th>
                  <th className="py-3 px-4">Hành động</th>
                  <th className="py-3 px-4">Đối tượng</th>
                  <th className="py-3 px-4">Chi tiết thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-ivory-50/50 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600 tabular-nums">
                      {formatDateTimeVn(log.occurredAtUtc)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-obsidian-900">{log.actorName}</div>
                      <div className="text-[10px] text-slate-500">{log.actorRole}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getActionBadgeClass(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[11px] bg-ivory-100 border border-ivory-200 px-2 py-0.5 rounded-md text-obsidian-900">
                        {log.entityType}: {log.entityId}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 leading-relaxed min-w-[280px]">
                      {log.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
