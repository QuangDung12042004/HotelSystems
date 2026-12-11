import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  closeConciergeModal,
  ConciergeServiceTab,
  openConciergeModal,
} from '../../../store/guestSlice';
import { ModalPortal } from '../../../components/ModalPortal';
import { formatDateVi, toDateInputValue } from '../../../utils/format';
import {
  CalendarIcon,
  CheckCircleIcon,
  CloseIcon,
  LeafIcon,
  PhoneIcon,
  UtensilsIcon,
} from '../../../components/Icons';

const CONCIERGE_STORAGE_KEY = 'asa_pms_concierge_requests';

interface ConciergeConfirmation {
  code: string;
  service: ConciergeServiceTab;
  optionName: string;
  date: string;
  timeSlot: string;
  guests: number;
  guestName: string;
  guestPhone: string;
  note: string;
}

const DINING_OPTIONS = [
  { id: 'candlelight', label: 'Bàn ánh nến hiên rừng (Forest Pavilion)', note: '18:00 – 22:30' },
  { id: 'tasting', label: 'Thực đơn Bếp trưởng 5 món & Rượu vang', note: 'Phục vụ riêng tư' },
  { id: 'afternoon-tea', label: 'Trà chiều giữa tầng tán cổ thụ', note: '15:00 – 17:30' },
];

const SPA_OPTIONS = [
  { id: 'herbal', label: 'Trị liệu Thảo mộc Sơn Trà 90 phút', note: '950k / khách' },
  { id: 'onsen', label: 'Ngâm khoáng Onsen đá núi lửa & Xông đá muối', note: '750k / khách' },
  { id: 'couple', label: 'Nghi lễ Tĩnh tại Đôi bên suối đá 120 phút', note: '2.100k / 2 khách' },
];

const TIME_SLOTS: Record<ConciergeServiceTab, string[]> = {
  dining: ['15:30', '18:00', '19:30', '20:30'],
  spa: ['09:30', '11:00', '14:30', '16:30', '19:00'],
};

export const ConciergeServiceModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.guest.conciergeModalTab);
  const guestAccount = useAppSelector((state) => state.guest.guestAccount);

  const todayStr = toDateInputValue(new Date());
  const [selectedOption, setSelectedOption] = useState(DINING_OPTIONS[0].id);
  const [date, setDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS.dining[2]);
  const [guests, setGuests] = useState(2);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<ConciergeConfirmation | null>(null);

  useEffect(() => {
    if (!activeTab) return;
    setSelectedOption(activeTab === 'dining' ? DINING_OPTIONS[0].id : SPA_OPTIONS[0].id);
    setTimeSlot(activeTab === 'dining' ? TIME_SLOTS.dining[2] : TIME_SLOTS.spa[1]);
    setGuestName(guestAccount?.fullName ?? '');
    setGuestPhone(guestAccount?.phone ?? '');
    setNote('');
    setError('');
    setConfirmation(null);
  }, [activeTab, guestAccount]);

  if (!activeTab) return null;

  const options = activeTab === 'dining' ? DINING_OPTIONS : SPA_OPTIONS;
  const slots = TIME_SLOTS[activeTab];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.trim();
    if (cleanName.length < 2) {
      setError('Vui lòng nhập họ tên quý khách.');
      return;
    }
    if (!/^[0-9+\s.-]{8,15}$/.test(cleanPhone)) {
      setError('Vui lòng nhập số điện thoại hợp lệ (8–15 chữ số).');
      return;
    }
    setError('');

    const optionObj = options.find((o) => o.id === selectedOption) ?? options[0];
    const receipt: ConciergeConfirmation = {
      code: `ASA-${activeTab === 'dining' ? 'DIN' : 'SPA'}-${String(Date.now()).slice(-5)}`,
      service: activeTab,
      optionName: optionObj.label,
      date,
      timeSlot,
      guests,
      guestName: cleanName,
      guestPhone: cleanPhone,
      note: note.trim(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem(CONCIERGE_STORAGE_KEY) || '[]');
      const next = Array.isArray(existing) ? [receipt, ...existing].slice(0, 12) : [receipt];
      localStorage.setItem(CONCIERGE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    setConfirmation(receipt);
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[80] bg-[#06120D]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
        onClick={() => dispatch(closeConciergeModal())}
      >
        <div
          className="bg-[#FAF6EE] text-forest-950 rounded-t-2xl sm:rounded-md border-t sm:border border-champagne-500/45 shadow-elevated w-full max-w-xl overflow-hidden animate-sheet-up sm:animate-scale-in sm:my-auto max-h-[92dvh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-[#091A13] text-ivory-50 px-5 sm:px-7 py-5 border-b border-champagne-400/30 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-champagne-300 font-semibold">
                Quản gia riêng ASA Grand · Nhánh 108
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-medium mt-0.5">
                {activeTab === 'dining'
                  ? 'Đặt bàn Bữa tối & Trà chiều'
                  : 'Đặt lịch ASA Herbal Spa & Onsen'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dispatch(closeConciergeModal())}
              aria-label="Đóng"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-sm bg-[#0F291E] border border-champagne-400/40 text-champagne-200 hover:bg-forest-800 transition"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {confirmation ? (
            <div className="p-6 sm:p-8 text-center space-y-5 pb-safe">
              <div className="w-12 h-12 rounded-sm bg-[#091A13] border border-champagne-400/50 text-champagne-300 flex items-center justify-center mx-auto">
                <CheckCircleIcon size={24} />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-[0.18em] font-semibold text-champagne-700">
                  Đã tiếp nhận yêu cầu đặc quyền
                </div>
                <h3 className="font-display text-2xl font-medium text-forest-950">
                  Hẹn đón tiếp {confirmation.guestName}
                </h3>
                <p className="text-xs sm:text-sm text-forest-900/75 max-w-md mx-auto leading-relaxed">
                  Đội ngũ quản gia sẽ xác nhận giữ chỗ qua điện thoại trong ít phút và chuẩn bị không gian riêng tư nhất cho quý khách.
                </p>
              </div>

              <div className="text-left rounded-sm bg-[#F2ECE0] border border-champagne-500/35 p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between pb-2.5 border-b border-champagne-500/30">
                  <span className="text-forest-900/65">Mã giữ chỗ</span>
                  <span className="font-mono font-bold text-forest-950 bg-white px-2.5 py-1 rounded-sm border border-champagne-500/40 text-xs">
                    {confirmation.code}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-forest-900/65 shrink-0">Trải nghiệm</span>
                  <span className="font-semibold text-forest-950 text-right">
                    {confirmation.optionName}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-forest-900/65">Thời gian</span>
                  <span className="font-semibold text-forest-950 tabular-nums">
                    {confirmation.timeSlot} · {formatDateVi(confirmation.date)} ({confirmation.guests} khách)
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-forest-900/65">Liên hệ</span>
                  <span className="font-mono font-semibold text-forest-950">
                    {confirmation.guestPhone}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => dispatch(closeConciergeModal())}
                className="w-full sm:w-auto min-h-[44px] px-7 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] shadow-gold-glow"
              >
                Hoàn tất
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-4 pb-safe">
              {/* Switch between Dining / Spa */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-sm bg-[#F2ECE0] border border-champagne-500/35">
                <button
                  type="button"
                  onClick={() => dispatch(openConciergeModal('dining'))}
                  className={`min-h-[40px] px-3 py-2 rounded-sm text-xs font-semibold inline-flex items-center justify-center gap-2 transition ${
                    activeTab === 'dining'
                      ? 'bg-[#091A13] text-champagne-200 shadow-sm'
                      : 'text-forest-900/75 hover:text-forest-950'
                  }`}
                >
                  <UtensilsIcon size={13} />
                  <span>Ẩm thực Rừng Đêm</span>
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(openConciergeModal('spa'))}
                  className={`min-h-[40px] px-3 py-2 rounded-sm text-xs font-semibold inline-flex items-center justify-center gap-2 transition ${
                    activeTab === 'spa'
                      ? 'bg-[#091A13] text-champagne-200 shadow-sm'
                      : 'text-forest-900/75 hover:text-forest-950'
                  }`}
                >
                  <LeafIcon size={13} />
                  <span>Thảo mộc Spa &amp; Onsen</span>
                </button>
              </div>

              {/* Experience Options */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-forest-900/80">
                  Chọn trải nghiệm mong muốn
                </div>
                <div className="space-y-2">
                  {options.map((opt) => {
                    const checked = selectedOption === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedOption(opt.id)}
                        className={`w-full text-left px-4 py-3 rounded-sm border transition flex items-center justify-between gap-3 ${
                          checked
                            ? 'bg-white border-[#091A13] ring-1 ring-[#091A13]/20'
                            : 'bg-[#F2ECE0]/60 border-champagne-500/35 hover:border-champagne-600/70'
                        }`}
                      >
                        <span className="text-xs sm:text-sm font-medium text-forest-950">
                          {opt.label}
                        </span>
                        <span className="text-[11px] font-mono text-champagne-700 shrink-0 tabular-nums">
                          {opt.note}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date, Time, Guests */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                    Ngày trải nghiệm
                  </label>
                  <div className="relative">
                    <CalendarIcon
                      size={14}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-700 pointer-events-none"
                    />
                    <input
                      type="date"
                      value={date}
                      min={todayStr}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-sm tabular-nums text-forest-950 outline-none focus:border-forest-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                    Số khách tham dự
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-sm border border-champagne-500/45 bg-white text-sm text-forest-950 outline-none focus:border-forest-800"
                  >
                    {[1, 2, 3, 4, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} khách
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Time Slots */}
              <div>
                <div className="text-xs font-medium text-forest-900/80 mb-1.5">
                  Khung giờ ưu tiên
                </div>
                <div className="flex flex-wrap gap-2">
                  {slots.map((slot) => {
                    const active = timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-sm font-mono text-xs tabular-nums border transition ${
                          active
                            ? 'bg-[#091A13] border-[#091A13] text-champagne-200 font-semibold'
                            : 'bg-white border-champagne-500/40 text-forest-900/80 hover:border-forest-800'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="VD: Nguyễn Thảo Vy"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800"
                  />
                </div>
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
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="VD: 0912345678"
                      className="w-full min-h-[44px] pl-9 pr-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white text-sm font-mono text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-forest-900/80 mb-1.5">
                  Ghi chú riêng cho quản gia (tùy chọn)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Kỷ niệm ngày cưới, bàn sát hiên rừng, dị ứng hải sản..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-sm border border-champagne-500/45 bg-white text-sm text-forest-950 placeholder:text-forest-900/40 outline-none focus:border-forest-800"
                />
              </div>

              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

              <div className="pt-3 border-t border-champagne-500/30 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => dispatch(closeConciergeModal())}
                  className="min-h-[44px] px-4 py-2 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-forest-900/75 hover:text-forest-950"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] px-6 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] shadow-gold-glow"
                >
                  Xác nhận giữ chỗ
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};
