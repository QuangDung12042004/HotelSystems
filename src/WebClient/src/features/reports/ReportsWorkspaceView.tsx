import React, { useMemo, useState } from 'react';
import { useRevenueReportQuery } from './api/reportQueries';
import { InvoiceSummaryItem } from './types/report.types';
import {
  calculateNights,
  formatDateVi,
  formatVnd,
  toDateInputValue,
} from '../../utils/format';
import { printHtmlDocument } from '../../utils/print';
import {
  AlertCircleIcon,
  CalendarIcon,
  CloseIcon,
  ReceiptIcon,
  RefreshIcon,
} from '../../components/Icons';

const formatSettledTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const ReportsWorkspaceView: React.FC = () => {
  const today = useMemo(() => new Date(), []);
  const initialFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toDateInputValue(d);
  }, []);

  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(toDateInputValue(today));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const reportQuery = useRevenueReportQuery(fromDate, toDate);
  const report = reportQuery.data;

  const applyPreset = (days: number | 'month') => {
    setSelectedDate(null);
    const now = new Date();
    const toStr = toDateInputValue(now);
    if (days === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(toDateInputValue(first));
      setToDate(toStr);
      return;
    }
    const from = new Date(now);
    from.setDate(now.getDate() - (days - 1));
    setFromDate(toDateInputValue(from));
    setToDate(toStr);
  };

  const roomRatio =
    report && report.grandTotalRevenue > 0
      ? Math.round((report.totalRoomRevenue / report.grandTotalRevenue) * 100)
      : 0;
  const posRatio = report && report.grandTotalRevenue > 0 ? 100 - roomRatio : 0;

  const visibleInvoices = useMemo(() => {
    const list = report?.invoices ?? [];
    if (!selectedDate) return list;
    return list.filter((inv) => inv.settledDateVn === selectedDate);
  }, [report?.invoices, selectedDate]);

  const handlePrintInvoice = (inv: InvoiceSummaryItem) => {

    const escapeHtml = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const nights = calculateNights(inv.checkInDate, inv.checkOutDate);

    printHtmlDocument(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa đơn ${escapeHtml(inv.bookingCode)} - ASA Grand</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #111827; max-width: 420px; margin: 0 auto; }
    h1 { font-size: 18px; margin: 0 0 4px; text-align: center; letter-spacing: 1px; }
    .sub { text-align: center; font-size: 12px; color: #6b7280; margin-bottom: 16px; }
    hr { border: none; border-top: 1px dashed #d1d5db; margin: 12px 0; }
    .row { display: flex; justify-content: space-between; font-size: 13px; margin: 6px 0; }
    .total { font-size: 16px; font-weight: bold; margin-top: 10px; }
    .foot { text-align: center; font-size: 11px; color: #6b7280; margin-top: 20px; }
  </style>
</head>
<body>
  <h1>ASA GRAND HOTEL</h1>
  <div class="sub">HÓA ĐƠN THANH TOÁN ĐÃ CHỐT</div>
  <hr />
  <div class="row"><span>Mã hóa đơn:</span><strong>${escapeHtml(inv.bookingCode)}</strong></div>
  <div class="row"><span>Phòng:</span><strong>P.${escapeHtml(inv.roomNumber)} (${escapeHtml(inv.roomTypeName)})</strong></div>
  <div class="row"><span>Khách hàng:</span><strong>${escapeHtml(inv.guestName)}</strong></div>
  <div class="row"><span>Số điện thoại:</span><span>${escapeHtml(inv.guestPhone)}</span></div>
  <div class="row"><span>Lưu trú:</span><span>${formatDateVi(inv.checkInDate)} → ${formatDateVi(inv.checkOutDate)} (${nights} đêm)</span></div>
  <div class="row"><span>Chốt hóa đơn:</span><span>${formatSettledTime(inv.settledAtUtc)}</span></div>
  <hr />
  <div class="row"><span>Tiền phòng:</span><span>${formatVnd(inv.roomRevenue)}</span></div>
  <div class="row"><span>Phí POS / Dịch vụ:</span><span>${formatVnd(inv.posRevenue)}</span></div>
  <hr />
  <div class="row total"><span>TỔNG THANH TOÁN:</span><span>${formatVnd(inv.totalAmount)}</span></div>
  <div class="foot">Cảm ơn Quý khách đã lưu trú tại ASA Grand Hotel!</div>
</body>
</html>`);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreset(7)}
            className="px-3.5 py-2 rounded-xl bg-ivory-100 hover:bg-ivory-200 text-xs font-semibold text-obsidian-900 transition"
          >
            7 ngày qua
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="px-3.5 py-2 rounded-xl bg-ivory-100 hover:bg-ivory-200 text-xs font-semibold text-obsidian-900 transition"
          >
            30 ngày qua
          </button>
          <button
            type="button"
            onClick={() => applyPreset('month')}
            className="px-3.5 py-2 rounded-xl bg-ivory-100 hover:bg-ivory-200 text-xs font-semibold text-obsidian-900 transition"
          >
            Tháng này
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Từ</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setSelectedDate(null);
                setFromDate(e.target.value);
              }}
              className="rounded-xl border border-ivory-200 bg-ivory-50/70 px-3 py-2 text-xs font-semibold tabular-nums outline-none focus:border-obsidian-900"
            />
            <span className="text-slate-500 font-semibold">Đến</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setSelectedDate(null);
                setToDate(e.target.value);
              }}
              className="rounded-xl border border-ivory-200 bg-ivory-50/70 px-3 py-2 text-xs font-semibold tabular-nums outline-none focus:border-obsidian-900"
            />
          </div>

          <button
            type="button"
            onClick={() => reportQuery.refetch()}
            className="p-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-100 text-slate-600 transition"
            title="Làm mới báo cáo"
          >
            <RefreshIcon size={15} className={reportQuery.isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {reportQuery.isLoading ? (
        <div className="p-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-ivory-200">
          Đang tổng hợp doanh thu từ các hóa đơn đã chốt...
        </div>
      ) : reportQuery.isError ? (
        <div className="p-8 text-center text-xs text-rose-600 bg-white rounded-2xl border border-rose-200 flex items-center justify-center gap-2">
          <AlertCircleIcon size={16} />
          {(reportQuery.error as Error).message}
        </div>
      ) : report ? (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-obsidian-950 text-white p-5 shadow-soft space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Doanh thu thực thu</span>
                <ReceiptIcon size={16} className="text-champagne-400" />
              </div>
              <div className="font-mono text-2xl font-extrabold text-champagne-400 tabular-nums">
                {formatVnd(report.grandTotalRevenue)}
              </div>
              <div className="text-[11px] text-slate-400">
                Từ <strong className="text-white">{report.invoiceCount}</strong> hóa đơn đã Check-out
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-ivory-200 p-5 shadow-soft space-y-2">
              <div className="text-xs text-slate-500 font-semibold">Tiền phòng thực thu</div>
              <div className="font-mono text-2xl font-extrabold text-obsidian-900 tabular-nums">
                {formatVnd(report.totalRoomRevenue)}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold">
                Chiếm {roomRatio}% tổng thực thu
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-ivory-200 p-5 shadow-soft space-y-2">
              <div className="text-xs text-slate-500 font-semibold">Phí POS thực thu</div>
              <div className="font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
                {formatVnd(report.totalPosRevenue)}
              </div>
              <div className="text-[11px] text-amber-700 font-semibold">
                Chiếm {posRatio}% tổng thực thu
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-ivory-200 p-5 shadow-soft space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Dự kiến (Chưa Check-out)</span>
                <CalendarIcon size={15} className="text-slate-400" />
              </div>
              <div className="font-mono text-2xl font-extrabold text-indigo-700 tabular-nums">
                {formatVnd(report.pendingRevenue)}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {report.checkedInCount} đang ở · {report.checkedOutCount} đã trả ·{' '}
                {report.cancelledCount} hủy · {report.noShowCount ?? 0} No-show
              </div>
            </div>
          </div>

          {/* Cashflow Reconciliation Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-ivory-200 px-5 py-4 shadow-soft flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Thực thu dòng tiền
                </div>
                <div className="font-mono text-lg font-extrabold text-emerald-700 tabular-nums mt-1">
                  {formatVnd(report.actualCollectedRevenue ?? report.grandTotalRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tổng tiền đã thu thực tế qua các giao dịch thanh toán
                </div>
              </div>
            </div>

            <div
              className={`rounded-2xl border px-5 py-4 shadow-soft flex items-center justify-between gap-3 ${
                (report.outstandingReceivable ?? 0) > 0
                  ? 'bg-rose-50/70 border-rose-200'
                  : 'bg-white border-ivory-200'
              }`}
            >
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Công nợ chưa thu (Đã Check-out)
                </div>
                <div
                  className={`font-mono text-lg font-extrabold tabular-nums mt-1 ${
                    (report.outstandingReceivable ?? 0) > 0 ? 'text-rose-700' : 'text-obsidian-900'
                  }`}
                >
                  {formatVnd(report.outstandingReceivable ?? 0)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {(report.outstandingReceivable ?? 0) > 0
                    ? 'Cần đối soát và thu hồi công nợ còn thiếu'
                    : 'Tất cả hóa đơn đã Check-out đều đã thu đủ'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-ivory-200 px-5 py-4 shadow-soft flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Cọc giữ lại (Hủy / No-show)
                </div>
                <div className="font-mono text-lg font-extrabold text-amber-700 tabular-nums mt-1">
                  {formatVnd(report.retainedCancellationRevenue ?? 0)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Tiền cọc giữ lại từ {report.cancelledCount + (report.noShowCount ?? 0)} đơn hủy &amp; No-show
                </div>
              </div>
            </div>
          </div>

          {/* Revenue Mix Bar */}
          <div className="bg-white rounded-2xl border border-ivory-200 p-5 shadow-soft space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-obsidian-900">Tỷ trọng thực thu Phòng vs POS</span>
              <span className="text-slate-500 tabular-nums">
                Phòng {roomRatio}% · POS {posRatio}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-ivory-100 overflow-hidden flex">
              <div
                className="h-full bg-obsidian-900 transition-all duration-500"
                style={{ width: `${roomRatio}%` }}
              />
              <div
                className="h-full bg-champagne-500 transition-all duration-500"
                style={{ width: `${posRatio}%` }}
              />
            </div>
          </div>

          {/* Daily Breakdown Table (Clickable rows to filter invoices) */}
          <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
            <div className="px-6 py-4 border-b border-ivory-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-obsidian-900">
                  Chi tiết doanh thu theo ngày chốt hóa đơn
                </h3>
                <p className="text-[11px] text-slate-500">
                  Bấm vào từng dòng ngày để xem danh sách hóa đơn phát sinh trong ngày đó
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {report.dailyBreakdown.length} ngày có hóa đơn
              </span>
            </div>

            {report.dailyBreakdown.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Chưa có hóa đơn nào được Check-out trong khoảng thời gian đã chọn.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5 font-semibold">Ngày chốt</th>
                      <th className="py-3 px-4 font-semibold text-right">Số hóa đơn</th>
                      <th className="py-3 px-4 font-semibold text-right">Tiền phòng</th>
                      <th className="py-3 px-4 font-semibold text-right">Phí POS</th>
                      <th className="py-3 px-5 font-semibold text-right">Tổng thực thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-100">
                    {report.dailyBreakdown.map((row) => {
                      const isSelected = selectedDate === row.date;
                      return (
                        <tr
                          key={row.date}
                          onClick={() => setSelectedDate(isSelected ? null : row.date)}
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-champagne-100/60' : 'hover:bg-ivory-50/70'
                          }`}
                        >
                          <td className="py-3 px-5 font-semibold text-obsidian-900 tabular-nums">
                            {formatDateVi(row.date)}
                            {isSelected && (
                              <span className="ml-2 text-[10px] font-bold text-champagne-600">
                                (Đang lọc)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.bookingCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatVnd(row.roomRevenue)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                            {formatVnd(row.posRevenue)}
                          </td>
                          <td className="py-3 px-5 text-right font-mono font-bold tabular-nums text-obsidian-900">
                            {formatVnd(row.totalRevenue)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Settled Invoices List */}
          <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
            <div className="px-6 py-4 border-b border-ivory-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ReceiptIcon size={16} className="text-champagne-600" />
                <h3 className="text-sm font-bold text-obsidian-900">
                  Danh sách hóa đơn đã thanh toán
                  {selectedDate ? ` — Ngày ${formatDateVi(selectedDate)}` : ''}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ivory-100 hover:bg-ivory-200 text-xs font-semibold text-obsidian-900"
                  >
                    <CloseIcon size={12} />
                    Xem tất cả hóa đơn
                  </button>
                )}
                <span className="text-xs text-slate-500 tabular-nums">
                  {visibleInvoices.length} hóa đơn
                </span>
              </div>
            </div>

            {visibleInvoices.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Không có hóa đơn đã thanh toán nào phù hợp bộ lọc hiện tại.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50 border-b border-ivory-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5 font-semibold">Mã hóa đơn</th>
                      <th className="py-3 px-4 font-semibold">Phòng</th>
                      <th className="py-3 px-4 font-semibold">Khách hàng</th>
                      <th className="py-3 px-4 font-semibold">Chốt lúc</th>
                      <th className="py-3 px-4 font-semibold text-right">Tiền phòng</th>
                      <th className="py-3 px-4 font-semibold text-right">Phí POS</th>
                      <th className="py-3 px-4 font-semibold text-right">Tổng tiền</th>
                      <th className="py-3 px-5 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-100">
                    {visibleInvoices.map((inv) => (
                      <tr key={inv.bookingId} className="hover:bg-ivory-50/70 transition">
                        <td className="py-3.5 px-5 font-mono font-bold text-obsidian-900 whitespace-nowrap">
                          {inv.bookingCode}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-obsidian-900">P.{inv.roomNumber}</div>
                          <div className="text-[11px] text-slate-500">{inv.roomTypeName}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-obsidian-900">{inv.guestName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {inv.guestPhone}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatSettledTime(inv.settledAtUtc)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatVnd(inv.roomRevenue)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                          {formatVnd(inv.posRevenue)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-obsidian-900 whitespace-nowrap">
                          {formatVnd(inv.totalAmount)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handlePrintInvoice(inv)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-ivory-300 bg-ivory-50 hover:bg-ivory-100 text-obsidian-900 font-semibold transition"
                          >
                            <ReceiptIcon size={12} className="text-champagne-600" />
                            In hóa đơn
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
