import React, { useMemo, useState } from 'react';
import {
  useChangeRoomMutation,
  useEarlyCheckOutMutation,
  useExtendStayMutation,
} from '../api/bookingQueries';
import {
  BookingStatus,
  PAYMENT_METHOD_LABEL,
  PaymentMethod,
} from '../types/booking.types';
import { RoomRackItem, RoomStatus } from '../../rooms/types/room.types';
import { formatDateVi, formatVnd, toDateInputValue } from '../../../utils/format';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  AlertCircleIcon,
  BedIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  LogOutIcon,
  SpinnerIcon,
} from '../../../components/Icons';

export interface StayOperationTarget {
  bookingId: string;
  bookingCode: string;
  roomId: string;
  roomNumber: string;
  guestName: string;
  status: BookingStatus;
  checkInDate: string;
  checkOutDate: string;
  pricePerNight: number;
}

interface StayOperationsModalProps {
  target: StayOperationTarget | null;
  allRooms: RoomRackItem[];
  onClose: () => void;
  onSuccessClose?: () => void;
}

type OpTab = 'change-room' | 'extend-stay' | 'early-checkout';

export const StayOperationsModal: React.FC<StayOperationsModalProps> = ({
  target,
  allRooms,
  onClose,
  onSuccessClose,
}) => {
  const changeRoomMutation = useChangeRoomMutation();
  const extendStayMutation = useExtendStayMutation();
  const earlyCheckOutMutation = useEarlyCheckOutMutation();

  const [tab, setTab] = useState<OpTab>('change-room');

  // Change room state
  const [newRoomId, setNewRoomId] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [applyPriceDiff, setApplyPriceDiff] = useState(true);

  // Extend stay state
  const [newCheckOutDate, setNewCheckOutDate] = useState('');

  // Early check-out state
  const [actualCheckOutDate, setActualCheckOutDate] = useState(() =>
    toDateInputValue(new Date())
  );
  const [penaltyAmount, setPenaltyAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.Cash);
  const [transactionRef, setTransactionRef] = useState('');

  const candidateRooms = useMemo(() => {
    if (!target) return [];
    return allRooms.filter((r) => {
      if (r.roomId === target.roomId) return false;
      if (r.roomStatus === RoomStatus.Maintenance) return false;
      if (target.status === BookingStatus.CheckedIn) {
        return r.roomStatus === RoomStatus.Available;
      }
      return true;
    });
  }, [allRooms, target]);

  if (!target) return null;

  const isCheckedIn = target.status === BookingStatus.CheckedIn;
  const currentCheckOutStr = target.checkOutDate.slice(0, 10);

  const selectedRoom = candidateRooms.find((r) => r.roomId === newRoomId);

  const handleDone = () => {
    onClose();
    onSuccessClose?.();
  };

  const handleChangeRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;

    changeRoomMutation.mutate(
      {
        bookingId: target.bookingId,
        bookingCode: target.bookingCode,
        newRoomId: selectedRoom.roomId,
        newRoomNumber: selectedRoom.roomNumber,
        reason: changeReason,
        applyPriceDifference: applyPriceDiff,
      },
      { onSuccess: handleDone }
    );
  };

  const handleExtendStay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckOutDate) return;

    extendStayMutation.mutate(
      {
        bookingId: target.bookingId,
        bookingCode: target.bookingCode,
        newCheckOutDate,
      },
      { onSuccess: handleDone }
    );
  };

  const handleEarlyCheckOut = (e: React.FormEvent) => {
    e.preventDefault();
    earlyCheckOutMutation.mutate(
      {
        bookingId: target.bookingId,
        bookingCode: target.bookingCode,
        actualCheckOutDate,
        penaltyAmount: Math.max(0, Number(penaltyAmount) || 0),
        paymentMethod,
        transactionRef,
      },
      { onSuccess: handleDone }
    );
  };

  const activeError =
    changeRoomMutation.error?.message ||
    extendStayMutation.error?.message ||
    earlyCheckOutMutation.error?.message;

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[80] bg-obsidian-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-lg overflow-hidden animate-scale-in my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              Điều chỉnh lưu trú — {target.bookingCode}
            </h3>
            <p className="text-[11px] text-slate-400">
              P.{target.roomNumber} · {target.guestName} · {formatDateVi(target.checkInDate)} →{' '}
              {formatDateVi(target.checkOutDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-4 flex gap-1.5 border-b border-ivory-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('change-room')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition ${
              tab === 'change-room'
                ? 'bg-obsidian-900 text-champagne-200'
                : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
            }`}
          >
            <BedIcon size={13} />
            Đổi phòng
          </button>
          <button
            type="button"
            onClick={() => setTab('extend-stay')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition ${
              tab === 'extend-stay'
                ? 'bg-obsidian-900 text-champagne-200'
                : 'bg-ivory-100 text-slate-600 hover:bg-ivory-200'
            }`}
          >
            <CalendarIcon size={13} />
            Gia hạn ở
          </button>
          {isCheckedIn && (
            <button
              type="button"
              onClick={() => setTab('early-checkout')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition ${
                tab === 'early-checkout'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <LogOutIcon size={13} />
              Trả sớm
            </button>
          )}
        </div>

        <div className="p-6 space-y-4">
          {activeError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircleIcon size={15} className="shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {/* TAB 1: CHANGE ROOM */}
          {tab === 'change-room' && (
            <form onSubmit={handleChangeRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Chọn phòng mới *
                </label>
                {candidateRooms.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    Hiện không có phòng trống khả dụng khác để chuyển sang.
                  </div>
                ) : (
                  <select
                    required
                    value={newRoomId}
                    onChange={(e) => setNewRoomId(e.target.value)}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2.5 text-xs outline-none focus:bg-white focus:border-obsidian-900"
                  >
                    <option value="">-- Chọn phòng trống --</option>
                    {candidateRooms.map((r) => (
                      <option key={r.roomId} value={r.roomId}>
                        P.{r.roomNumber} — {r.roomTypeName} (Tầng {r.floor}) ·{' '}
                        {formatVnd(r.basePricePerNight)}/đêm
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-ivory-50 border border-ivory-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyPriceDiff}
                  onChange={(e) => setApplyPriceDiff(e.target.checked)}
                  className="mt-0.5 accent-obsidian-900"
                />
                <div className="text-xs">
                  <div className="font-bold text-obsidian-900">
                    Tính chênh lệch giá vào Sổ cái Folio
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tự động cộng/trừ phần chênh lệch cho các đêm còn lại (bỏ tích nếu nâng hạng miễn phí).
                  </div>
                </div>
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Lý do đổi phòng (tùy chọn)
                </label>
                <input
                  type="text"
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="VD: Khách muốn nâng hạng Suite / Sự cố điều hòa..."
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2 text-xs outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={!selectedRoom || changeRoomMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {changeRoomMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <CheckIcon size={14} />
                  )}
                  Xác nhận đổi phòng
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: EXTEND STAY */}
          {tab === 'extend-stay' && (
            <form onSubmit={handleExtendStay} className="space-y-4">
              <div className="p-3 rounded-xl bg-ivory-50 border border-ivory-200 text-xs text-slate-700">
                Ngày trả phòng hiện tại: <strong>{formatDateVi(target.checkOutDate)}</strong> · Đơn
                giá hiện tại: <strong className="font-mono">{formatVnd(target.pricePerNight)}/đêm</strong>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Ngày trả phòng mới (phải sau {formatDateVi(target.checkOutDate)}) *
                </label>
                <input
                  type="date"
                  required
                  min={currentCheckOutStr}
                  value={newCheckOutDate}
                  onChange={(e) => setNewCheckOutDate(e.target.value)}
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3.5 py-2.5 text-sm font-mono outline-none focus:bg-white focus:border-obsidian-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={!newCheckOutDate || extendStayMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {extendStayMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <CheckIcon size={14} />
                  )}
                  Xác nhận gia hạn
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: EARLY CHECK-OUT */}
          {tab === 'early-checkout' && isCheckedIn && (
            <form onSubmit={handleEarlyCheckOut} className="space-y-4">
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                Trả phòng sớm hơn dự kiến (<strong>{formatDateVi(target.checkOutDate)}</strong>). Hệ
                thống sẽ giải phóng lịch phòng các đêm chưa ở, tự trừ tiền phòng thừa vào Folio và
                chốt Check-out ngay.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Ngày trả phòng thực tế *
                  </label>
                  <input
                    type="date"
                    required
                    value={actualCheckOutDate}
                    onChange={(e) => setActualCheckOutDate(e.target.value)}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2 text-xs font-mono outline-none focus:bg-white focus:border-rose-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phí phạt trả sớm (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={penaltyAmount}
                    onChange={(e) => setPenaltyAmount(e.target.value)}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2 text-xs font-mono outline-none focus:bg-white focus:border-rose-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phương thức tất toán / hoàn dư
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(Number(e.target.value) as PaymentMethod)}
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2 text-xs outline-none focus:bg-white focus:border-rose-600"
                  >
                    {(
                      [
                        PaymentMethod.Cash,
                        PaymentMethod.BankTransfer,
                        PaymentMethod.VietQr,
                        PaymentMethod.Card,
                      ] as PaymentMethod[]
                    ).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABEL[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mã giao dịch (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="FT261201..."
                    className="w-full rounded-xl border border-ivory-300 bg-ivory-50/50 px-3 py-2 text-xs font-mono outline-none focus:bg-white focus:border-rose-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-ivory-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-ivory-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={earlyCheckOutMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {earlyCheckOutMutation.isPending ? (
                    <SpinnerIcon size={14} />
                  ) : (
                    <LogOutIcon size={14} />
                  )}
                  Xác nhận trả phòng sớm
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
