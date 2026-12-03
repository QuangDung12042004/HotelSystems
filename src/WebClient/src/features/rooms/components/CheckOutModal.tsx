import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useAppDispatch, useAppSelector } from '../../../store';
import { closeCheckOutModal } from '../../../store/uiSlice';
import { CheckOutFormValues, checkOutSchema } from '../schemas/roomSchemas';
import { useCheckOutMutation } from '../api/roomQueries';
import { useBookingFolioQuery } from '../../bookings/api/bookingQueries';
import { ModalPortal } from '../../../components/ModalPortal';
import {
  FOLIO_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PaymentMethod,
} from '../../bookings/types/booking.types';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
} from '../../../utils/format';
import { buildVietQrUrl, VIETQR_BANK } from '../../../utils/vietqr';
import {
  AlertCircleIcon,
  CloseIcon,
  LogOutIcon,
  ReceiptIcon,
  SpinnerIcon,
} from '../../../components/Icons';

const POS_PRESETS = [
  { label: '+50k', amount: 50_000 },
  { label: '+100k', amount: 100_000 },
  { label: '+200k', amount: 200_000 },
  { label: '+500k', amount: 500_000 },
];

export const CheckOutModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const room = useAppSelector((state) => state.ui.checkOutRoom);
  const checkOutMutation = useCheckOutMutation();
  const folioQuery = useBookingFolioQuery(room?.currentBookingId ?? null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.Cash);
  const [transactionRef, setTransactionRef] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckOutFormValues>({
    resolver: yupResolver(checkOutSchema),
    defaultValues: {
      additionalPosCharges: 0,
    },
  });

  useEffect(() => {
    if (room) {
      reset({ additionalPosCharges: 0 });
      setPaymentMethod(PaymentMethod.Cash);
      setTransactionRef('');
      checkOutMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (!room || !room.currentBookingId) return null;

  const folio = folioQuery.data;
  const extraCharges = Math.max(0, Number(watch('additionalPosCharges')) || 0);
  const existingPosCharges = room.currentPosCharges ?? 0;
  const nights = calculateNights(room.checkInDate, room.checkOutDate);
  const roomSubtotal = nights * room.basePricePerNight;

  const currentTotal = folio ? folio.totalAmount : roomSubtotal + existingPosCharges;
  const paidAmount = folio ? folio.paidAmount : 0;
  const grandTotal = currentTotal + extraCharges;
  const balanceToCollect = Math.max(0, grandTotal - paidAmount);

  const handleClose = () => {
    dispatch(closeCheckOutModal());
  };

  const handlePrintInvoice = () => {
    const win = window.open('', '_blank', 'width=480,height=740');
    if (!win) return;

    const escapeHtml = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const safeGuest = escapeHtml(room.currentGuestName || 'Khách lưu trú');
    const safeBooking = escapeHtml(room.currentBookingCode || '');
    const safeRoom = escapeHtml(`P.${room.roomNumber} (${room.roomTypeCode})`);

    const folioRows =
      folio && folio.items.length > 0
        ? folio.items
            .map(
              (item) =>
                `<div class="row"><span>${escapeHtml(item.description)}</span><span>${formatVnd(item.amount)}</span></div>`
            )
            .join('')
        : `<div class="row"><span>Tiền phòng (${nights} đêm):</span><span>${formatVnd(roomSubtotal)}</span></div>
           <div class="row"><span>Phí POS nhà hàng đã treo:</span><span>${formatVnd(existingPosCharges)}</span></div>`;

    win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa đơn ${safeBooking || safeRoom} - ASA Grand</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #111827; max-width: 420px; margin: 0 auto; }
    h1 { font-size: 18px; margin: 0 0 4px; text-align: center; letter-spacing: 1px; }
    .sub { text-align: center; font-size: 12px; color: #6b7280; margin-bottom: 16px; }
    hr { border: none; border-top: 1px dashed #d1d5db; margin: 12px 0; }
    .row { display: flex; justify-content: space-between; font-size: 13px; margin: 6px 0; gap: 12px; }
    .total { font-size: 16px; font-weight: bold; margin-top: 10px; }
    .foot { text-align: center; font-size: 11px; color: #6b7280; margin-top: 20px; }
  </style>
</head>
<body>
  <h1>ASA GRAND HOTEL</h1>
  <div class="sub">PHIẾU THANH TOÁN LƯU TRÚ &amp; SỔ CÁI FOLIO</div>
  <hr />
  <div class="row"><span>Mã booking:</span><strong>${safeBooking}</strong></div>
  <div class="row"><span>Phòng:</span><strong>${safeRoom}</strong></div>
  <div class="row"><span>Khách hàng:</span><strong>${safeGuest}</strong></div>
  <div class="row"><span>Lưu trú:</span><span>${formatDateVi(room.checkInDate)} → ${formatDateVi(room.checkOutDate)} (${nights} đêm)</span></div>
  <hr />
  ${folioRows}
  ${extraCharges > 0 ? `<div class="row"><span>Phụ thu tại quầy / Minibar:</span><span>${formatVnd(extraCharges)}</span></div>` : ''}
  <hr />
  <div class="row"><span>Tổng phát sinh:</span><strong>${formatVnd(grandTotal)}</strong></div>
  <div class="row"><span>Đã đặt cọc / thanh toán:</span><span>-${formatVnd(paidAmount)}</span></div>
  <div class="row total"><span>CÒN PHẢI THU (${escapeHtml(PAYMENT_METHOD_LABEL[paymentMethod])}):</span><span>${formatVnd(balanceToCollect)}</span></div>
  <div class="foot">Cảm ơn Quý khách đã lưu trú tại ASA Grand Hotel!</div>
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const addPreset = (delta: number) => {
    setValue('additionalPosCharges', extraCharges + delta, {
      shouldValidate: true,
    });
  };

  const onSubmit = (values: CheckOutFormValues) => {
    checkOutMutation.mutate(
      {
        bookingId: room.currentBookingId!,
        additionalPosCharges: values.additionalPosCharges,
        paymentMethod,
        transactionRef: transactionRef.trim() || undefined,
        roomNumber: room.roomNumber,
      },
      {
        onSuccess: () => {
          reset();
          dispatch(closeCheckOutModal());
        },
      }
    );
  };

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[70] bg-obsidian-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl border border-ivory-200 shadow-elevated w-full max-w-lg overflow-hidden animate-scale-in my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-rose-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
              <ReceiptIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Trả phòng &amp; Chốt hóa đơn — P.{room.roomNumber}
              </h2>
              <p className="text-xs text-rose-200/80">
                {room.currentGuestName} · {room.currentBookingCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-rose-200/70 hover:text-white hover:bg-white/10 transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {checkOutMutation.isError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircleIcon size={16} className="shrink-0 mt-0.5" />
              <span>{checkOutMutation.error.message}</span>
            </div>
          )}

          {/* Folio Breakdown */}
          <div className="rounded-xl bg-ivory-50 border border-ivory-200 p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Lưu trú</span>
              <span className="font-semibold text-obsidian-900 tabular-nums">
                {formatDateVi(room.checkInDate)} → {formatDateVi(room.checkOutDate)} ({nights} đêm)
              </span>
            </div>

            {folio && folio.items.length > 0 ? (
              <div className="pt-2 border-t border-ivory-200 space-y-1.5 max-h-36 overflow-y-auto">
                {folio.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span className="text-slate-600 truncate">
                      <span className="font-semibold text-obsidian-900">
                        [{FOLIO_TYPE_LABEL[item.type] ?? item.typeName}]
                      </span>{' '}
                      {item.description}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        item.amount < 0 ? 'text-emerald-700' : 'text-obsidian-900'
                      }`}
                    >
                      {item.amount > 0 ? '+' : ''}
                      {formatVnd(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tiền phòng cơ bản</span>
                  <span className="font-mono font-bold text-obsidian-900 tabular-nums">
                    {formatVnd(roomSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phí POS nhà hàng đã treo</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      existingPosCharges > 0 ? 'text-amber-700' : 'text-slate-400'
                    }`}
                  >
                    {formatVnd(existingPosCharges)}
                  </span>
                </div>
              </>
            )}

            {paidAmount > 0 && (
              <div className="flex justify-between pt-2 border-t border-ivory-200 text-emerald-700 font-semibold">
                <span>Đã đặt cọc / thanh toán trước</span>
                <span className="font-mono tabular-nums">-{formatVnd(paidAmount)}</span>
              </div>
            )}
          </div>

          {/* POS Additional Charges */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Phụ thu thêm tại quầy / Minibar (VNĐ)
              </label>
              {extraCharges > 0 && (
                <button
                  type="button"
                  onClick={() => setValue('additionalPosCharges', 0, { shouldValidate: true })}
                  className="text-[11px] text-rose-600 hover:underline font-medium"
                >
                  Đặt về 0
                </button>
              )}
            </div>

            <input
              type="number"
              min={0}
              step={10000}
              {...register('additionalPosCharges')}
              className="w-full rounded-xl border border-ivory-300 px-3.5 py-2 text-sm font-mono font-semibold tabular-nums bg-ivory-50/50 focus:bg-white focus:border-rose-600 outline-none transition"
            />
            {errors.additionalPosCharges && (
              <p className="text-xs text-rose-600 mt-1">
                {errors.additionalPosCharges.message}
              </p>
            )}

            <div className="flex flex-wrap gap-1.5 mt-2">
              {POS_PRESETS.map((preset) => (
                <button
                  key={preset.amount}
                  type="button"
                  onClick={() => addPreset(preset.amount)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-ivory-100 hover:bg-ivory-200 text-obsidian-900 border border-ivory-200 transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Phương thức thanh toán phần còn lại
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  PaymentMethod.Cash,
                  PaymentMethod.BankTransfer,
                  PaymentMethod.VietQr,
                  PaymentMethod.Card,
                ] as PaymentMethod[]
              ).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition ${
                    paymentMethod === m
                      ? 'border-obsidian-900 bg-obsidian-900 text-champagne-200'
                      : 'border-ivory-300 bg-ivory-50 text-slate-700 hover:bg-ivory-100'
                  }`}
                >
                  {PAYMENT_METHOD_LABEL[m]}
                </button>
              ))}
            </div>
            {paymentMethod === PaymentMethod.VietQr && balanceToCollect > 0 && (
              <div className="rounded-xl border border-champagne-300 bg-champagne-50/70 p-3 flex items-center gap-3.5">
                <img
                  src={buildVietQrUrl(
                    balanceToCollect,
                    `ASA ${folio?.bookingCode ?? room.currentBookingCode ?? room.roomNumber}`
                  )}
                  alt="VietQR TPBank Check-out"
                  className="w-28 h-28 rounded-lg border border-ivory-200 bg-white object-contain shrink-0"
                />
                <div className="space-y-1 text-xs min-w-0">
                  <div className="font-bold text-obsidian-900">
                    Quét VietQR {VIETQR_BANK.bankName}
                  </div>
                  <div className="text-slate-600">
                    STK: <strong className="font-mono text-obsidian-900">{VIETQR_BANK.accountNo}</strong> ·{' '}
                    {VIETQR_BANK.accountDisplayName}
                  </div>
                  <div className="text-slate-600">
                    Số tiền:{' '}
                    <strong className="font-mono text-champagne-700">
                      {formatVnd(balanceToCollect)}
                    </strong>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    CK: ASA {folio?.bookingCode ?? room.currentBookingCode ?? room.roomNumber}
                  </div>
                </div>
              </div>
            )}
            {paymentMethod !== PaymentMethod.Cash && (
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="Mã tham chiếu giao dịch / Mã chuẩn chi (tùy chọn)..."
                className="w-full rounded-xl border border-ivory-300 px-3.5 py-2 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            )}
          </div>

          {/* Grand Total / Balance Due */}
          <div className="rounded-xl bg-obsidian-900 text-white p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-300">
                {paidAmount > 0 ? 'Số tiền còn phải thu khi Check-out' : 'Tổng thanh toán khi Check-out'}
              </div>
              <div className="text-[11px] text-slate-400">
                Tổng phát sinh: {formatVnd(grandTotal)} · {PAYMENT_METHOD_LABEL[paymentMethod]}
              </div>
            </div>
            <div className="text-xl font-extrabold font-mono text-champagne-400 tabular-nums">
              {formatVnd(balanceToCollect)}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-ivory-200">
            <button
              type="button"
              onClick={handlePrintInvoice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-ivory-300 bg-ivory-50 hover:bg-ivory-100 text-obsidian-900 text-xs font-semibold transition"
            >
              <ReceiptIcon size={14} className="text-champagne-600" />
              In hóa đơn
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-ivory-100 transition"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={checkOutMutation.isPending}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition flex items-center gap-2 disabled:opacity-60"
              >
                {checkOutMutation.isPending ? (
                  <SpinnerIcon size={15} />
                ) : (
                  <LogOutIcon size={15} />
                )}
                {checkOutMutation.isPending ? 'Đang trả phòng...' : 'Xác nhận Check-out'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
};
