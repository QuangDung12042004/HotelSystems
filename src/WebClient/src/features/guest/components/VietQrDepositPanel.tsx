import React, { useState } from 'react';
import {
  PublicBookingLookupResult,
  useSubmitPublicDepositMutation,
} from '../api/guestQueries';
import { formatVnd } from '../../../utils/format';
import { buildVietQrUrl, VIETQR_BANK } from '../../../utils/vietqr';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  SpinnerIcon,
} from '../../../components/Icons';

interface VietQrDepositPanelProps {
  bookingCode: string;
  guestPhone: string;
  totalAmount: number;
  paidAmount: number;
  pendingDepositAmount?: number;
  balanceDue: number;
  syncedToServer?: boolean;
  onDeposited?: (updated: PublicBookingLookupResult) => void;
}

const DEPOSIT_TIERS: Array<{ label: string; percent: number }> = [
  { label: 'Cọc 30%', percent: 0.3 },
  { label: 'Cọc 50%', percent: 0.5 },
  { label: 'Thanh toán 100%', percent: 1 },
];

export const VietQrDepositPanel: React.FC<VietQrDepositPanelProps> = ({
  bookingCode,
  guestPhone,
  totalAmount,
  paidAmount,
  pendingDepositAmount = 0,
  balanceDue,
  syncedToServer = true,
  onDeposited,
}) => {
  const depositMutation = useSubmitPublicDepositMutation();
  const [selectedPercent, setSelectedPercent] = useState<number>(0.3);
  const [transactionRef, setTransactionRef] = useState('');
  const [copiedMemo, setCopiedMemo] = useState(false);

  const remaining = Math.max(0, balanceDue - pendingDepositAmount);
  const depositAmount =
    selectedPercent >= 1
      ? remaining
      : Math.max(10_000, Math.round((remaining * selectedPercent) / 1000) * 1000);

  const transferMemo = `ASA ${bookingCode}`;
  const qrUrl = buildVietQrUrl(depositAmount, transferMemo);

  const handleCopyMemo = () => {
    void navigator.clipboard?.writeText(transferMemo);
    setCopiedMemo(true);
    window.setTimeout(() => setCopiedMemo(false), 2000);
  };

  const handleConfirmDeposit = () => {
    depositMutation.mutate(
      {
        code: bookingCode,
        phone: guestPhone,
        amount: depositAmount,
        method: 4, // VietQR
        transactionRef: transactionRef.trim() || undefined,
      },
      {
        onSuccess: (updated) => {
          onDeposited?.(updated);
        },
      }
    );
  };

  if (balanceDue <= 0 && paidAmount > 0) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-900 flex items-center gap-2.5">
        <CheckCircleIcon size={18} className="text-emerald-600 shrink-0" />
        <div>
          <div className="font-bold">Đơn đặt phòng đã được thanh toán đủ</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            Đã thanh toán: <strong className="font-mono">{formatVnd(paidAmount)}</strong> /{' '}
            {formatVnd(totalAmount)}
          </div>
        </div>
      </div>
    );
  }

  if (pendingDepositAmount > 0 && remaining <= 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 flex items-center gap-2.5 text-left">
        <CheckCircleIcon size={18} className="text-amber-600 shrink-0" />
        <div>
          <div className="font-bold">Đã tiếp nhận yêu cầu xác nhận cọc</div>
          <div className="text-[11px] text-amber-800 mt-0.5">
            Số tiền <strong className="font-mono">{formatVnd(pendingDepositAmount)}</strong> đang chờ lễ tân đối soát sao kê ngân hàng.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-champagne-400/50 bg-champagne-100/25 p-4 space-y-3.5 text-left">
      {pendingDepositAmount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px] text-amber-900">
          Đã khai báo cọc <strong className="font-mono">{formatVnd(pendingDepositAmount)}</strong> (chờ lễ tân đối soát). Đơn của bạn được bảo vệ không tự hủy trong lúc chờ duyệt.
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-obsidian-900">
            Đặt cọc giữ phòng nhanh qua VietQR
          </div>
          <div className="text-[11px] text-slate-500">
            {paidAmount > 0 ? (
              <>
                Đã cọc <strong className="text-emerald-700">{formatVnd(paidAmount)}</strong> · Còn
                lại <strong className="text-obsidian-900">{formatVnd(remaining)}</strong>
              </>
            ) : (
              <>Chọn mức đặt cọc để đảm bảo giữ phòng &amp; rút ngắn thủ tục Check-in</>
            )}
          </div>
        </div>
      </div>

      {/* Tier selector */}
      <div className="grid grid-cols-3 gap-2">
        {DEPOSIT_TIERS.map((tier) => {
          const active = selectedPercent === tier.percent;
          return (
            <button
              key={tier.percent}
              type="button"
              onClick={() => setSelectedPercent(tier.percent)}
              className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                active
                  ? 'border-obsidian-900 bg-obsidian-900 text-champagne-200 shadow-sm'
                  : 'border-ivory-300 bg-white text-obsidian-900 hover:bg-ivory-50'
              }`}
            >
              {tier.label}
            </button>
          );
        })}
      </div>

      {/* QR + Bank Info */}
      <div className="rounded-xl bg-white border border-ivory-200 p-3.5 flex flex-col sm:flex-row items-center gap-4">
        <div className="w-36 h-36 rounded-xl border border-ivory-200 bg-ivory-50 overflow-hidden shrink-0 flex items-center justify-center">
          <img
            src={qrUrl}
            alt={`VietQR ${bookingCode}`}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex-1 w-full space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Ngân hàng</span>
            <strong className="text-obsidian-900">{VIETQR_BANK.bankName}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Số tài khoản</span>
            <strong className="font-mono text-obsidian-900">{VIETQR_BANK.accountNo}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Chủ tài khoản</span>
            <strong className="text-obsidian-900">{VIETQR_BANK.accountDisplayName}</strong>
          </div>
          <div className="flex justify-between items-center pt-1 border-t border-ivory-100">
            <span className="text-slate-500">Số tiền cọc</span>
            <strong className="font-mono text-sm text-champagne-600">
              {formatVnd(depositAmount)}
            </strong>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-500">Nội dung CK</span>
            <button
              type="button"
              onClick={handleCopyMemo}
              className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-ivory-100 hover:bg-ivory-200 text-obsidian-900 transition"
              title="Bấm để sao chép nội dung chuyển khoản"
            >
              {copiedMemo ? 'Đã copy ✓' : transferMemo}
            </button>
          </div>
        </div>
      </div>

      {depositMutation.isError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-start gap-1.5">
          <AlertCircleIcon size={14} className="shrink-0 mt-0.5" />
          <span>{depositMutation.error.message}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          placeholder="Mã giao dịch ngân hàng (tùy chọn, VD: FT2612...)"
          className="flex-1 rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-obsidian-900"
        />
        <button
          type="button"
          disabled={!syncedToServer || depositMutation.isPending}
          onClick={handleConfirmDeposit}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition shadow-sm"
        >
          {depositMutation.isPending ? <SpinnerIcon size={14} /> : <CheckIcon size={14} />}
          {depositMutation.isPending
            ? 'Đang xác nhận...'
            : `Xác nhận đã chuyển ${formatVnd(depositAmount)}`}
        </button>
      </div>
    </div>
  );
};
