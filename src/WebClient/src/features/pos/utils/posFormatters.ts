import { PosOrderDto, PosPaymentMethod } from '../types/pos.types';
import { formatVnd } from '../../../utils/format';

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const formatOrderDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const printPosReceipt = (order: PosOrderDto): void => {
  const win = window.open('', '_blank', 'width=420,height=720');
  if (!win) return;

  const targetPlace =
    order.paymentMethod === PosPaymentMethod.ChargeToRoom
      ? `Phòng ${order.roomNumber ?? '—'}${order.tableNumber ? ` (${order.tableNumber})` : ''}`
      : order.tableNumber
      ? order.tableNumber
      : 'Tại quầy nhà hàng';

  const rowsHtml = order.items
    .map(
      (i) => `
      <tr>
        <td style="padding:6px 0; border-bottom:1px dashed #e2e8f0;">
          <div style="font-weight:600;">${escapeHtml(i.menuItemName)}</div>
          <div style="font-size:11px; color:#64748b;">${escapeHtml(formatVnd(i.unitPrice))} × ${i.quantity}</div>
        </td>
        <td style="padding:6px 0; text-align:right; font-weight:700; border-bottom:1px dashed #e2e8f0; vertical-align:top;">
          ${escapeHtml(formatVnd(i.unitPrice * i.quantity))}
        </td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa đơn POS ${escapeHtml(order.orderCode)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f1722; margin: 20px; font-size: 13px; }
    .box { max-width: 340px; margin: 0 auto; }
    .center { text-align: center; }
    .line { border-top: 1px dashed #94a3b8; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; }
  </style>
</head>
<body>
  <div class="box">
    <div class="center">
      <div style="font-size:16px; font-weight:800; letter-spacing:1px;">ASA GRAND HOTEL</div>
      <div style="font-size:11px; color:#64748b;">ASA Ocean Dining &amp; Room Service POS</div>
    </div>
    <div class="line"></div>
    <div style="font-size:12px; line-height:1.6;">
      <div><strong>Mã đơn:</strong> ${escapeHtml(order.orderCode)}</div>
      <div><strong>Thời gian:</strong> ${escapeHtml(formatOrderDateTime(order.createdAt))}</div>
      <div><strong>Phục vụ:</strong> ${escapeHtml(targetPlace)}</div>
      ${order.guestName ? `<div><strong>Khách:</strong> ${escapeHtml(order.guestName)}</div>` : ''}
      <div><strong>Thu ngân:</strong> @${escapeHtml(order.createdBy)}</div>
      <div><strong>Thanh toán:</strong> ${order.paymentMethod === PosPaymentMethod.ChargeToRoom ? 'Treo bill vào phòng' : 'Tiền mặt tại quầy'}</div>
      ${order.note ? `<div><strong>Ghi chú bếp:</strong> ${escapeHtml(order.note)}</div>` : ''}
    </div>
    <div class="line"></div>
    <table>${rowsHtml}</table>
    <div style="margin-top:10px; font-size:12px; line-height:1.7;">
      <div style="display:flex; justify-content:space-between;">
        <span>Tạm tính:</span>
        <span>${escapeHtml(formatVnd(order.subTotal || order.totalAmount))}</span>
      </div>
      ${
        order.discountAmount > 0
          ? `<div style="display:flex; justify-content:space-between; color:#b45309;">
              <span>Giảm giá:</span>
              <span>-${escapeHtml(formatVnd(order.discountAmount))}</span>
            </div>`
          : ''
      }
      <div style="display:flex; justify-content:space-between; font-size:15px; font-weight:800; margin-top:4px;">
        <span>TỔNG CỘNG:</span>
        <span>${escapeHtml(formatVnd(order.totalAmount))}</span>
      </div>
    </div>
    <div class="line"></div>
    <div class="center" style="font-size:11px; color:#64748b;">
      Cảm ơn quý khách đã dùng bữa tại ASA Grand Hotel!
    </div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
};
