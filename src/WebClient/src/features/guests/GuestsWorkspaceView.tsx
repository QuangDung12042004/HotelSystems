import React, { useEffect, useMemo, useState } from 'react';
import {
  useGuestDetailQuery,
  useGuestsCrmQuery,
  useUpdateGuestMutation,
} from './api/guestCrmQueries';
import { GuestSummaryItem, IdentityType } from './types/guestCrm.types';
import { BookingStatus } from '../bookings/types/booking.types';
import { formatDateVi, formatVnd, getInitials } from '../../utils/format';
import { ModalPortal } from '../../components/ModalPortal';
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  PhoneIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  StarIcon,
  UsersIcon,
} from '../../components/Icons';

type FilterMode = 'all' | 'vip' | 'missing-id';

const BOOKING_STATUS_LABEL: Record<BookingStatus, { label: string; cls: string }> = {
  [BookingStatus.Pending]: { label: 'Chờ duyệt', cls: 'bg-slate-100 text-slate-700' },
  [BookingStatus.Confirmed]: {
    label: 'Chờ nhận phòng',
    cls: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
  [BookingStatus.CheckedIn]: {
    label: 'Đang lưu trú',
    cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  [BookingStatus.CheckedOut]: {
    label: 'Đã trả phòng',
    cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
  [BookingStatus.Cancelled]: {
    label: 'Đã hủy',
    cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  [BookingStatus.NoShow]: {
    label: 'Không đến (No-show)',
    cls: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200',
  },
};

export const GuestsWorkspaceView: React.FC = () => {
  const [keyword, setKeyword] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);

  const guestsQuery = useGuestsCrmQuery(keyword);
  const detailQuery = useGuestDetailQuery(selectedGuestId);
  const updateMutation = useUpdateGuestMutation();

  // Form state inside Guest Detail Drawer
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [identityType, setIdentityType] = useState<IdentityType>(IdentityType.Cccd);
  const [identityNumber, setIdentityNumber] = useState('');
  const [nationality, setNationality] = useState('VN');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [isVip, setIsVip] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (detailQuery.data) {
      const g = detailQuery.data;
      setFullName(g.fullName);
      setPhone(g.phone);
      setEmail(g.email ?? '');
      setIdentityType(g.identityType ?? IdentityType.Cccd);
      setIdentityNumber(g.identityNumber ?? '');
      setNationality(g.nationality || 'VN');
      setDateOfBirth(g.dateOfBirth ? g.dateOfBirth.slice(0, 10) : '');
      setIsVip(g.isVip);
      setNotes(g.notes ?? '');
    }
  }, [detailQuery.data]);

  const allGuests = useMemo(() => guestsQuery.data ?? [], [guestsQuery.data]);

  const displayedGuests = useMemo<GuestSummaryItem[]>(() => {
    if (filterMode === 'vip') return allGuests.filter((g) => g.isVip);
    if (filterMode === 'missing-id') return allGuests.filter((g) => !g.identityNumber);
    return allGuests;
  }, [allGuests, filterMode]);

  const vipCount = useMemo(() => allGuests.filter((g) => g.isVip).length, [allGuests]);
  const missingIdCount = useMemo(
    () => allGuests.filter((g) => !g.identityNumber).length,
    [allGuests]
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGuestId) return;

    updateMutation.mutate({
      id: selectedGuestId,
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      identityType: identityNumber.trim() ? identityType : null,
      identityNumber: identityNumber.trim() || null,
      nationality: nationality.trim() || 'VN',
      dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`).toISOString() : null,
      isVip,
      notes: notes.trim() || null,
    });
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* KPI & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'all'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
            }`}
          >
            Tất cả ({allGuests.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('vip')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'vip'
                ? 'bg-obsidian-900 text-champagne-300 shadow-sm'
                : 'bg-champagne-100/60 text-obsidian-900 hover:bg-champagne-200/70'
            }`}
          >
            <StarIcon size={13} className="text-champagne-500" />
            Khách VIP ({vipCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('missing-id')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'missing-id'
                ? 'bg-obsidian-900 text-champagne-200 shadow-sm'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            Chưa bổ sung CCCD ({missingIdCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <SearchIcon
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm tên, SĐT, CCCD/Passport, email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 text-xs outline-none transition"
            />
          </div>
          <button
            type="button"
            onClick={() => guestsQuery.refetch()}
            className="p-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-100 text-slate-600 transition"
            title="Làm mới danh bạ"
          >
            <RefreshIcon size={15} className={guestsQuery.isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Guests Directory Table */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
        {guestsQuery.isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Đang tải danh bạ khách lưu trú...
          </div>
        ) : guestsQuery.isError ? (
          <div className="p-8 text-center text-xs text-rose-600 flex items-center justify-center gap-2">
            <AlertCircleIcon size={16} />
            {(guestsQuery.error as Error).message}
          </div>
        ) : displayedGuests.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <UsersIcon size={24} className="mx-auto text-slate-300" />
            <p className="text-sm font-bold text-obsidian-900">
              Chưa có hồ sơ khách hàng phù hợp
            </p>
            <p className="text-xs text-slate-500">
              Hồ sơ khách hàng sẽ tự động được tạo và đồng bộ ngay khi khách đặt phòng hoặc làm thủ tục Check-in.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5 font-semibold">Khách hàng</th>
                  <th className="py-3.5 px-4 font-semibold">Liên hệ</th>
                  <th className="py-3.5 px-4 font-semibold">Giấy tờ tùy thân</th>
                  <th className="py-3.5 px-4 font-semibold">Quốc tịch</th>
                  <th className="py-3.5 px-4 font-semibold">Ghi chú sở thích</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {displayedGuests.map((g) => (
                  <tr key={g.id} className="hover:bg-ivory-50/70 transition">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-obsidian-900 text-champagne-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                          {getInitials(g.fullName)}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-obsidian-900">
                            <span>{g.fullName}</span>
                            {g.isVip && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-champagne-100 text-champagne-700 ring-1 ring-champagne-400/50 text-[10px] font-bold">
                                <StarIcon size={10} />
                                VIP
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Từ {formatDateVi(g.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-semibold text-obsidian-900">{g.phone}</div>
                      <div className="text-[11px] text-slate-500">{g.email || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {g.identityNumber ? (
                        <div>
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px] mr-1.5">
                            {g.identityType === IdentityType.Passport ? 'Passport' : 'CCCD'}
                          </span>
                          <span className="font-mono font-semibold text-obsidian-900">
                            {g.identityNumber}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium">
                          Chưa khai báo
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {g.nationality || 'VN'}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-slate-600">
                      {g.notes || <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedGuestId(g.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-ivory-300 bg-white hover:bg-obsidian-900 hover:text-white text-obsidian-900 font-semibold transition"
                      >
                        <ShieldIcon size={13} />
                        Hồ sơ &amp; Lịch sử
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Guest Detail & Stay History Drawer */}
      {selectedGuestId && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedGuestId(null)}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-ivory-200 flex flex-col overflow-hidden animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-5 bg-obsidian-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-champagne-500/20 text-champagne-300 flex items-center justify-center font-bold text-sm">
                  {getInitials(detailQuery.data?.fullName ?? fullName)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold">
                      {detailQuery.data?.fullName ?? 'Hồ sơ khách lưu trú'}
                    </h3>
                    {isVip && (
                      <span className="px-2 py-0.5 rounded-full bg-champagne-500/25 text-champagne-300 text-[10px] font-bold">
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    Khai báo tạm trú CCCD/Passport, hạng VIP &amp; lịch sử đặt phòng
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGuestId(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {detailQuery.isLoading ? (
              <div className="p-12 text-center text-xs text-slate-500 flex-1">
                Đang tải chi tiết hồ sơ khách hàng...
              </div>
            ) : detailQuery.isError ? (
              <div className="p-8 text-center text-xs text-rose-600 flex-1">
                {(detailQuery.error as Error).message}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Summary KPI Strip */}
                {detailQuery.data && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-ivory-50 border border-ivory-200">
                      <div className="text-[11px] text-slate-500">Tổng lượt lưu trú</div>
                      <div className="text-lg font-extrabold font-mono text-obsidian-900 mt-0.5">
                        {detailQuery.data.totalStaysCount} lần
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-ivory-50 border border-ivory-200">
                      <div className="text-[11px] text-slate-500">Tổng đơn đặt phòng</div>
                      <div className="text-lg font-extrabold font-mono text-obsidian-900 mt-0.5">
                        {detailQuery.data.bookings.length} đơn
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <div className="text-[11px] text-emerald-800">Tổng chi tiêu đã chốt</div>
                      <div className="text-lg font-extrabold font-mono text-emerald-900 mt-0.5">
                        {formatVnd(detailQuery.data.totalSpent)}
                      </div>
                    </div>
                  </div>
                )}

                {/* Edit Profile Form */}
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-2xl border border-ivory-200 bg-ivory-50/40 p-5 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-obsidian-900">
                        Thông tin cá nhân &amp; Giấy tờ lưu trú
                      </h4>
                      <label className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-100/80 border border-champagne-400/40 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isVip}
                          onChange={(e) => setIsVip(e.target.checked)}
                          className="w-3.5 h-3.5 accent-obsidian-900"
                        />
                        <span className="text-xs font-bold text-obsidian-900">Khách VIP</span>
                      </label>
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                      Đặc quyền Khách VIP: tự động giảm <strong>10% tiền phòng</strong> khi đặt mới và ưu tiên giữ phòng <strong>6 giờ</strong> (thay vì 3 giờ).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Họ và tên *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-obsidian-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Số điện thoại *
                      </label>
                      <div className="relative">
                        <PhoneIcon
                          size={13}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-ivory-300 bg-white font-mono text-xs outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="khachhang@email.com"
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-obsidian-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Ngày sinh
                      </label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-obsidian-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Loại giấy tờ
                      </label>
                      <select
                        value={identityType}
                        onChange={(e) => setIdentityType(Number(e.target.value) as IdentityType)}
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs outline-none focus:border-obsidian-900"
                      >
                        <option value={IdentityType.Cccd}>CCCD / CMND</option>
                        <option value={IdentityType.Passport}>Hộ chiếu (Passport)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Số CCCD / Hộ chiếu
                      </label>
                      <input
                        type="text"
                        value={identityNumber}
                        onChange={(e) => setIdentityNumber(e.target.value)}
                        placeholder="VD: 079204001234"
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 font-mono text-xs uppercase outline-none focus:border-obsidian-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Quốc tịch
                      </label>
                      <input
                        type="text"
                        value={nationality}
                        onChange={(e) => setNationality(e.target.value)}
                        placeholder="VN"
                        className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 font-mono text-xs uppercase outline-none focus:border-obsidian-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Ghi chú sở thích / Lưu ý phục vụ
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="VD: Dị ứng hải sản, thích phòng tầng cao yên tĩnh..."
                      className="w-full rounded-xl border border-ivory-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-obsidian-900"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold transition disabled:opacity-60"
                    >
                      {updateMutation.isPending ? (
                        <SpinnerIcon size={14} />
                      ) : (
                        <CheckIcon size={14} />
                      )}
                      Lưu cập nhật hồ sơ
                    </button>
                  </div>
                </form>

                {/* Booking Stay History */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-obsidian-900">
                    Lịch sử đặt phòng &amp; Lưu trú ({detailQuery.data?.bookings.length ?? 0})
                  </h4>
                  {!detailQuery.data || detailQuery.data.bookings.length === 0 ? (
                    <div className="p-6 rounded-xl border border-ivory-200 text-center text-xs text-slate-500">
                      Chưa có đơn đặt phòng nào được liên kết.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detailQuery.data.bookings.map((b) => {
                        const st =
                          BOOKING_STATUS_LABEL[b.status] ??
                          BOOKING_STATUS_LABEL[BookingStatus.Pending];
                        return (
                          <div
                            key={b.bookingId}
                            className="p-3.5 rounded-xl border border-ivory-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-obsidian-900">
                                  {b.bookingCode}
                                </span>
                                <span className="font-semibold text-slate-700">
                                  P.{b.roomNumber} ({b.roomTypeName})
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {formatDateVi(b.checkInDate)} → {formatDateVi(b.checkOutDate)} ·{' '}
                                {b.adults} người lớn
                                {b.children > 0 ? `, ${b.children} trẻ em` : ''}
                              </div>
                            </div>
                            <div className="font-mono font-bold text-obsidian-900 tabular-nums">
                              {formatVnd(b.totalAmount)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
