import React, { useState } from 'react';
import { useAppSelector } from '../../../store';
import { isAdminOrManager } from '../../../store/authSlice';
import {
  useAddFolioItemMutation,
  useBookingFolioQuery,
  useRecordPaymentMutation,
  useRejectBookingPaymentMutation,
  useVerifyBookingPaymentMutation,
} from '../api/bookingQueries';
import {
  BookingStatus,
  FOLIO_TYPE_LABEL,
  FolioItemType,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  PAYMENT_TYPE_LABEL,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from '../types/booking.types';
import { formatDateVi, formatVnd } from '../../../utils/format';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  PlusIcon,
  ReceiptIcon,
  SpinnerIcon,
} from '../../../components/Icons';

interface BookingFolioModalProps {
  bookingId: string | null;
  onClose: () => void;
}

const formatTimeVn = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
};

export const BookingFolioModal: React.FC<BookingFolioModalProps> = ({
  bookingId,
  onClose,
}) => {
  const user = useAppSelector((state) => state.auth.user);
  const canDiscount = isAdminOrManager(user?.role);
  const folioQuery = useBookingFolioQuery(bookingId);
  const addFolioMutation = useAddFolioItemMutation();
  const recordPaymentMutation = useRecordPaymentMutation();
  const verifyPaymentMutation = useVerifyBookingPaymentMutation();
  const rejectPaymentMutation = useRejectBookingPaymentMutation();

  // Form thêm dòng Folio
  const [folioType, setFolioType] = useState<FolioItemType>(FolioItemType.Minibar);
  const [folioDesc, setFolioDesc] = useState('');
  const [folioAmount, setFolioAmount] = useState('');

  // Form thu tiền / đặt cọc / hoàn tiền
  const [payType, setPayType] = useState<PaymentType>(PaymentType.Deposit);
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.Cash);
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  if (!bookingId) return null;

  const folio = folioQuery.data;
  const canAddCharge =
    folio &&
    folio.status !== BookingStatus.Cancelled &&
    folio.status !== BookingStatus.NoShow &&
    folio.status !== BookingStatus.CheckedOut;

  const handleAddFolio = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(folioAmount);
    if (!bookingId || !folioDesc.trim() || Number.isNaN(numeric) || numeric === 0) return;

    // Nếu chọn Giảm giá mà nhân viên nhập số dương -> tự động đổi dấu sang âm theo chuẩn sổ cái
    const signedAmount =
      folioType === FolioItemType.Discount ? -Math.abs(numeric) : numeric;

    addFolioMutation.mutate(
      {
        bookingId,
        type: folioType,
        description: folioDesc.trim(),
        amount: signedAmount,
      },
      {
        onSuccess: () => {
          setFolioDesc('');
          setFolioAmount('');
        },
      }
    );
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(payAmount);
    if (!bookingId || Number.isNaN(numeric) || numeric <= 0) return;

    recordPaymentMutation.mutate(
      {
        bookingId,
        amount: numeric,
        method: payMethod,
        type: payType,
        transactionRef: payRef.trim() || undefined,
        note: payNote.trim() || undefined,
      },
      {
        onSuccess: () => {
          setPayAmount('');
          setPayRef('');
          setPayNote('');
        },
      }
    );
  };

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[80] bg-obsidian-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-obsidian-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-champagne-500/20 text-champagne-300 flex items-center justify-center">
              <ReceiptIcon size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                Sổ cái Hóa đơn (Folio) {folio ? `— ${folio.bookingCode}` : ''}
              </h3>
              {folio && (
                <p className="text-xs text-slate-400">
                  P.{folio.roomNumber} ({folio.roomTypeName}) · {folio.guestName} ·{' '}
                  {formatDateVi(folio.checkInDate)} → {formatDateVi(folio.checkOutDate)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {folioQuery.isLoading ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Đang tải sổ cái hóa đơn &amp; thanh toán...
            </div>
          ) : folioQuery.isError || !folio ? (
            <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircleIcon size={16} />
              <span>{(folioQuery.error as Error)?.message || 'Không thể tải Folio.'}</span>
            </div>
          ) : (
            <>
              {/* 3 Financial KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-ivory-50 border border-ivory-200">
                  <div className="text-[11px] text-slate-500">Tổng phí phát sinh</div>
                  <div className="text-lg font-extrabold font-mono text-obsidian-900 mt-0.5 tabular-nums">
                    {formatVnd(folio.totalAmount)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="text-[11px] text-emerald-800">Đã xác minh thanh toán</div>
                  <div className="text-lg font-extrabold font-mono text-emerald-900 mt-0.5 tabular-nums">
                    {formatVnd(folio.paidAmount)}
                  </div>
                  {folio.pendingDepositAmount > 0 && (
                    <div className="text-[11px] font-semibold text-amber-700 mt-1">
                      Chờ đối soát: {formatVnd(folio.pendingDepositAmount)}
                    </div>
                  )}
                </div>
                <div
                  className={`p-4 rounded-xl border ${
                    folio.balanceDue > 0
                      ? 'bg-amber-50/80 border-amber-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-[11px] text-slate-600">Còn phải thu (Balance)</div>
                  <div className="text-lg font-extrabold font-mono text-obsidian-950 mt-0.5 tabular-nums">
                    {formatVnd(folio.balanceDue)}
                  </div>
                </div>
              </div>

              {/* Section 1: Folio Items */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-obsidian-900">
                  1. Chi tiết các khoản phí &amp; điều chỉnh ({folio.items.length})
                </h4>

                <div className="rounded-xl border border-ivory-200 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] text-slate-500">
                        <th className="py-2.5 px-3.5 font-semibold">Loại</th>
                        <th className="py-2.5 px-3.5 font-semibold">Nội dung</th>
                        <th className="py-2.5 px-3.5 font-semibold">Người ghi</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Số tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ivory-100">
                      {folio.items.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-slate-400">
                            Chưa có dòng bút toán nào.
                          </td>
                        </tr>
                      ) : (
                        folio.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-3.5 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-ivory-100 text-obsidian-900 font-semibold text-[10px]">
                                {FOLIO_TYPE_LABEL[item.type] ?? item.typeName}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5">
                              <div className="font-medium text-obsidian-900">{item.description}</div>
                              <div className="text-[10px] text-slate-400">
                                {formatTimeVn(item.createdAt)}
                                {item.referenceCode ? ` · Ref: ${item.referenceCode}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-500">{item.createdBy}</td>
                            <td
                              className={`py-2.5 px-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                item.amount < 0 ? 'text-emerald-700' : 'text-obsidian-900'
                              }`}
                            >
                              {item.amount > 0 ? '+' : ''}
                              {formatVnd(item.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {canAddCharge && (
                  <form
                    onSubmit={handleAddFolio}
                    className="p-3.5 rounded-xl bg-ivory-50/80 border border-ivory-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Loại khoản mục
                      </label>
                      <select
                        value={folioType}
                        onChange={(e) => setFolioType(Number(e.target.value) as FolioItemType)}
                        className="w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-2 text-xs outline-none"
                      >
                        <option value={FolioItemType.Minibar}>Minibar / Giặt ủi</option>
                        <option value={FolioItemType.EarlyCheckIn}>Nhận phòng sớm</option>
                        <option value={FolioItemType.LateCheckOut}>Trả phòng muộn</option>
                        {canDiscount && (
                          <>
                            <option value={FolioItemType.Discount}>Giảm giá (tự trừ)</option>
                            <option value={FolioItemType.Adjustment}>Điều chỉnh (+/-)</option>
                          </>
                        )}
                        <option value={FolioItemType.Tax}>Thuế / Phí dịch vụ</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Nội dung mô tả
                      </label>
                      <input
                        type="text"
                        required
                        value={folioDesc}
                        onChange={(e) => setFolioDesc(e.target.value)}
                        placeholder="VD: 2 nước suối / Giảm giá VIP"
                        className="w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-xs outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Số tiền (VNĐ)
                      </label>
                      <input
                        type="number"
                        required
                        step={1000}
                        value={folioAmount}
                        onChange={(e) => setFolioAmount(e.target.value)}
                        placeholder={folioType === FolioItemType.Adjustment ? '-50000 hoặc 50000' : '50000'}
                        className="w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-xs font-mono outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={addFolioMutation.isPending}
                        className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-semibold disabled:opacity-60"
                      >
                        {addFolioMutation.isPending ? (
                          <SpinnerIcon size={13} />
                        ) : (
                          <PlusIcon size={13} />
                        )}
                        Thêm
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Section 2: Payments */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-obsidian-900">
                  2. Lịch sử Đặt cọc / Thanh toán / Hoàn tiền ({folio.payments.length})
                </h4>

                <div className="rounded-xl border border-ivory-200 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] text-slate-500">
                        <th className="py-2.5 px-3.5 font-semibold">Giao dịch</th>
                        <th className="py-2.5 px-3.5 font-semibold">Phương thức</th>
                        <th className="py-2.5 px-3.5 font-semibold">Ghi chú / Mã GD</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Số tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ivory-100">
                      {folio.payments.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-slate-400">
                            Chưa có giao dịch thanh toán nào.
                          </td>
                        </tr>
                      ) : (
                        folio.payments.map((p) => {
                          const isPendingVerify = p.status === PaymentStatus.PendingVerification;
                          const isRejected = p.status === PaymentStatus.Rejected;
                          return (
                            <tr key={p.id} className={isPendingVerify ? 'bg-amber-50/40' : undefined}>
                              <td className="py-2.5 px-3.5 whitespace-nowrap space-y-1">
                                <div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      p.type === PaymentType.Refund
                                        ? 'bg-rose-50 text-rose-700'
                                        : p.type === PaymentType.Deposit
                                          ? 'bg-indigo-50 text-indigo-700'
                                          : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                  >
                                    {PAYMENT_TYPE_LABEL[p.type] ?? p.typeName}
                                  </span>
                                </div>
                                <div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      isPendingVerify
                                        ? 'bg-amber-100 text-amber-800'
                                        : isRejected
                                          ? 'bg-rose-100 text-rose-700'
                                          : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                  >
                                    {PAYMENT_STATUS_LABEL[p.status] ?? p.statusName}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3.5 whitespace-nowrap font-medium text-obsidian-900">
                                {PAYMENT_METHOD_LABEL[p.method] ?? p.methodName}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <div className="text-obsidian-900">{p.note || '—'}</div>
                                <div className="text-[10px] text-slate-400">
                                  {formatTimeVn(p.paidAtUtc)} · {p.recordedBy}
                                  {p.transactionRef ? ` · Ref: ${p.transactionRef}` : ''}
                                  {p.verifiedBy ? ` · Đối soát: ${p.verifiedBy}` : ''}
                                </div>
                                {isPendingVerify && (
                                  <div className="mt-2 flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={
                                        verifyPaymentMutation.isPending ||
                                        rejectPaymentMutation.isPending
                                      }
                                      onClick={() =>
                                        verifyPaymentMutation.mutate({
                                          bookingId: folio.bookingId,
                                          paymentId: p.id,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition disabled:opacity-60"
                                    >
                                      <CheckIcon size={11} />
                                      Xác nhận tiền về
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        verifyPaymentMutation.isPending ||
                                        rejectPaymentMutation.isPending
                                      }
                                      onClick={() => {
                                        const reason = window.prompt(
                                          'Lý do từ chối giao dịch (tùy chọn):',
                                          'Chưa nhận được tiền trên sao kê'
                                        );
                                        if (reason !== null) {
                                          rejectPaymentMutation.mutate({
                                            bookingId: folio.bookingId,
                                            paymentId: p.id,
                                            reason,
                                          });
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-[11px] font-bold transition disabled:opacity-60"
                                    >
                                      <CloseIcon size={11} />
                                      Từ chối
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td
                                className={`py-2.5 px-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                  isRejected
                                    ? 'text-slate-400 line-through'
                                    : isPendingVerify
                                      ? 'text-amber-700'
                                      : p.type === PaymentType.Refund
                                        ? 'text-rose-600'
                                        : 'text-emerald-700'
                                }`}
                              >
                                {p.type === PaymentType.Refund ? '-' : '+'}
                                {formatVnd(p.amount)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Record payment / deposit / refund form */}
                <form
                  onSubmit={handleRecordPayment}
                  className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/80 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Loại giao dịch
                      </label>
                      <select
                        value={payType}
                        onChange={(e) => setPayType(Number(e.target.value) as PaymentType)}
                        className="w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-2 text-xs outline-none"
                      >
                        {folio.status !== BookingStatus.Cancelled &&
                          folio.status !== BookingStatus.NoShow && (
                          <>
                            <option value={PaymentType.Deposit}>Thu đặt cọc</option>
                            <option value={PaymentType.Settlement}>Thu thanh toán</option>
                          </>
                        )}
                        <option value={PaymentType.Refund}>Hoàn tiền cho khách</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Phương thức
                      </label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(Number(e.target.value) as PaymentMethod)}
                        className="w-full rounded-lg border border-ivory-300 bg-white px-2.5 py-2 text-xs outline-none"
                      >
                        <option value={PaymentMethod.Cash}>Tiền mặt</option>
                        <option value={PaymentMethod.BankTransfer}>Chuyển khoản</option>
                        <option value={PaymentMethod.VietQr}>VietQR</option>
                        <option value={PaymentMethod.Card}>Thẻ (POS)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Số tiền (VNĐ)
                      </label>
                      <input
                        type="number"
                        required
                        min={1000}
                        step={1000}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={folio.balanceDue > 0 ? String(folio.balanceDue) : '500000'}
                        className="w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-xs font-mono outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Mã giao dịch (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="FT261201..."
                        className="w-full rounded-lg border border-ivory-300 bg-white px-3 py-2 text-xs font-mono outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Ghi chú (VD: Khách chuyển cọc 50% giữ phòng)..."
                      className="flex-1 rounded-lg border border-ivory-300 bg-white px-3 py-2 text-xs outline-none"
                    />
                    <button
                      type="submit"
                      disabled={recordPaymentMutation.isPending}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {recordPaymentMutation.isPending ? (
                        <SpinnerIcon size={13} />
                      ) : (
                        <CheckIcon size={13} />
                      )}
                      Ghi nhận giao dịch
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
