import React, { useState } from 'react';
import {
  useCreatePromoCodeMutation,
  usePromoCodesQuery,
  useSimulateVietQrWebhookMutation,
  useTogglePromoCodeMutation,
} from './api/promoQueries';
import { formatVnd, toDateInputValue } from '../../utils/format';
import { CheckCircleIcon, PlusIcon, SpinnerIcon, StarIcon } from '../../components/Icons';

export const PromosWorkspaceView: React.FC = () => {
  const { data: promos = [], isLoading } = usePromoCodesQuery();
  const createPromo = useCreatePromoCodeMutation();
  const togglePromo = useTogglePromoCodeMutation();
  const simulateWebhook = useSimulateVietQrWebhookMutation();

  const today = new Date();
  const nextMonth = new Date(today);
  nextMonth.setMonth(today.getMonth() + 3);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<1 | 2>(1);
  const [discountValue, setDiscountValue] = useState('15');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('500000');
  const [minOrderAmount, setMinOrderAmount] = useState('1000000');
  const [validFrom, setValidFrom] = useState(toDateInputValue(today));
  const [validTo, setValidTo] = useState(toDateInputValue(nextMonth));
  const [maxUses, setMaxUses] = useState('100');

  const [simBookingCode, setSimBookingCode] = useState('');
  const [simAmount, setSimAmount] = useState('500000');

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !description.trim()) return;

    createPromo.mutate(
      {
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue) || 0,
        maxDiscountAmount:
          discountType === 1 && Number(maxDiscountAmount) > 0
            ? Number(maxDiscountAmount)
            : null,
        minOrderAmount: Number(minOrderAmount) || 0,
        validFromUtc: new Date(`${validFrom}T00:00:00.000Z`).toISOString(),
        validToUtc: new Date(`${validTo}T23:59:59.000Z`).toISOString(),
        maxUses: Number(maxUses) || 0,
      },
      {
        onSuccess: () => {
          setCode('');
          setDescription('');
        },
      }
    );
  };

  const handleSimulateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simBookingCode.trim() || Number(simAmount) <= 0) return;
    simulateWebhook.mutate({
      bookingCode: simBookingCode.trim().toUpperCase(),
      amount: Number(simAmount),
    });
  };

  const activeCount = promos.filter((p) => p.isActive).length;
  const totalUses = promos.reduce((sum, p) => sum + p.currentUses, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-champagne-600">
            Doanh thu &amp; Tự động hóa thanh toán
          </span>
          <h1 className="font-display text-2xl font-bold text-obsidian-900 mt-1">
            Mã giảm giá (Voucher), Giá cuối tuần &amp; Webhook VietQR
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý khuyến mãi đặt phòng, phụ thu cuối tuần tự động (+15% đêm T6 &amp; T7) và đối soát chuyển khoản VietQR tự động.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-champagne-50 border border-champagne-200 text-xs font-bold text-obsidian-900">
            Đang hoạt động: <span className="text-champagne-700">{activeCount}</span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            Lượt đã dùng: <span className="font-mono">{totalUses}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Promo Form */}
        <form
          onSubmit={handleCreatePromo}
          className="bg-white rounded-2xl border border-ivory-200 shadow-soft p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-ivory-100">
            <StarIcon size={16} className="text-champagne-600" />
            <h2 className="text-sm font-bold text-obsidian-900">Tạo mã giảm giá mới</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Mã Voucher *
              </label>
              <input
                type="text"
                required
                placeholder="VD: SUMMER15"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono uppercase bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Loại giảm giá
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(Number(e.target.value) as 1 | 2)}
                className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              >
                <option value={1}>Theo phần trăm (%)</option>
                <option value={2}>Số tiền cố định (đ)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Mô tả ưu đãi *
            </label>
            <input
              type="text"
              required
              placeholder="VD: Giảm 15% kỳ nghỉ cuối tuần"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {discountType === 1 ? 'Mức giảm (%)' : 'Số tiền giảm (đ)'}
              </label>
              <input
                type="number"
                min={1}
                max={discountType === 1 ? 100 : undefined}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            </div>

            {discountType === 1 ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Giảm tối đa (đ)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Lượt tối đa (0 = ∞)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Đơn tối thiểu (đ)
              </label>
              <input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            </div>
            {discountType === 1 && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Lượt tối đa (0 = ∞)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-ivory-200 text-xs font-mono bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Hiệu lực từ
              </label>
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-ivory-200 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Đến ngày
              </label>
              <input
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-ivory-200 text-xs bg-ivory-50/50 focus:bg-white focus:border-obsidian-900 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={createPromo.isPending}
            className="w-full py-2.5 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {createPromo.isPending ? <SpinnerIcon size={14} /> : <PlusIcon size={14} />}
            Phát hành mã giảm giá
          </button>
        </form>

        {/* Promo Table + VietQR Webhook Simulator */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-ivory-200 shadow-soft overflow-hidden">
            <div className="px-5 py-3.5 border-b border-ivory-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-obsidian-900">Danh sách mã khuyến mãi</h2>
              <span className="text-[11px] text-slate-500">
                Phụ thu cuối tuần (T6 &amp; T7): <strong className="text-amber-700">+15% tự động</strong>
              </span>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Đang tải danh sách mã...</div>
            ) : promos.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Chưa có mã giảm giá nào.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-ivory-50/80 border-b border-ivory-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Mã</th>
                      <th className="py-2.5 px-4">Ưu đãi</th>
                      <th className="py-2.5 px-4">Đơn tối thiểu</th>
                      <th className="py-2.5 px-4">Lượt dùng</th>
                      <th className="py-2.5 px-4 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-100">
                    {promos.map((promo) => (
                      <tr key={promo.id} className="hover:bg-ivory-50/50">
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-obsidian-900 bg-champagne-100/80 border border-champagne-300 px-2 py-0.5 rounded-md">
                            {promo.code}
                          </span>
                          <div className="text-[11px] text-slate-500 mt-1 max-w-[200px] truncate">
                            {promo.description}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-emerald-700 whitespace-nowrap">
                          {promo.discountType === 1
                            ? `-${promo.discountValue}%${
                                promo.maxDiscountAmount
                                  ? ` (tối đa ${formatVnd(promo.maxDiscountAmount)})`
                                  : ''
                              }`
                            : `-${formatVnd(promo.discountValue)}`}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {formatVnd(promo.minOrderAmount)}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {promo.currentUses} / {promo.maxUses === 0 ? '∞' : promo.maxUses}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              togglePromo.mutate({ id: promo.id, isActive: !promo.isActive })
                            }
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                              promo.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            {promo.isActive ? 'Đang bật' : 'Tạm khóa'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Automated VietQR Webhook Card */}
          <div className="bg-obsidian-950 text-white rounded-2xl p-5 shadow-elevated space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-champagne-400">
                  Đối soát tự động SePay / Casso / PayOS
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">
                  Webhook VietQR tự động duyệt cọc &amp; gửi biên lai
                </h3>
              </div>
              <code className="text-[11px] font-mono bg-white/10 px-3 py-1 rounded-lg text-champagne-300">
                POST /api/webhooks/vietqr
              </code>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Khi ngân hàng báo biến động số dư có nội dung chứa mã đơn (VD: <code className="text-champagne-300">ASA BK-20261203-XXXXXX</code>), hệ thống tự động khớp giao dịch, duyệt cọc (hoặc ghi nhận mới), chuyển đơn sang <strong>Confirmed</strong>, bắn SignalR và gửi email biên lai cho khách.
            </p>

            <form onSubmit={handleSimulateWebhook} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <input
                type="text"
                required
                placeholder="Mã đơn (VD: BK-20261203-...)"
                value={simBookingCode}
                onChange={(e) => setSimBookingCode(e.target.value.toUpperCase())}
                className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono text-white placeholder:text-slate-400 outline-none focus:border-champagne-400"
              />
              <input
                type="number"
                required
                min={1000}
                step={1000}
                placeholder="Số tiền chuyển khoản"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono text-white placeholder:text-slate-400 outline-none focus:border-champagne-400"
              />
              <button
                type="submit"
                disabled={simulateWebhook.isPending}
                className="px-4 py-2.5 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-obsidian-950 text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {simulateWebhook.isPending ? (
                  <SpinnerIcon size={14} />
                ) : (
                  <CheckCircleIcon size={14} />
                )}
                Giả lập Webhook tiền về
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
