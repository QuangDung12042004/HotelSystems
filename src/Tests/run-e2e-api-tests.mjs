import test from 'node:test';
import assert from 'node:assert/strict';

const API_BASE = (globalThis.process?.env?.ASA_API_BASE || 'http://localhost:5000/api').replace(/\/$/, '');
const REQUIRE_LIVE = globalThis.process?.env?.ASA_REQUIRE_LIVE === '1';

async function apiRequest(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, data };
}

async function checkGatewayOnline() {
  try {
    const res = await fetch(`${API_BASE}/rooms/public`, {
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const formatIsoDateOffset = (daysOffset) => {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  vnNow.setUTCDate(vnNow.getUTCDate() + daysOffset);
  const y = vnNow.getUTCFullYear();
  const m = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnNow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

test('ASA_PMS Live Full-Stack E2E API Flow via ApiGateway (5000)', async (t) => {
  const online = await checkGatewayOnline();
  if (!online) {
    if (REQUIRE_LIVE) {
      assert.fail(`Gateway ${API_BASE} is offline while ASA_REQUIRE_LIVE=1`);
    }
    t.skip(`Backend Gateway (${API_BASE}) chưa bật — bỏ qua Live E2E (chạy start-asa.bat để bật Live E2E).`);
    return;
  }

  let managerToken = '';
  let createdRoomId = '';

  try {
    await t.test('1. Public Rooms & Public Restaurant Menu APIs', async () => {
      const d1 = formatIsoDateOffset(1);
      const d2 = formatIsoDateOffset(3);
      const roomsRes = await apiRequest(`/rooms/public?checkIn=${d1}T00:00:00.000Z&checkOut=${d2}T00:00:00.000Z`);
      assert.equal(roomsRes.status, 200);
      assert.ok(Array.isArray(roomsRes.data) && roomsRes.data.length > 0);

      const menuRes = await apiRequest('/pos/menu/public');
      assert.equal(menuRes.status, 200);
      assert.ok(Array.isArray(menuRes.data) && menuRes.data.length > 0);
    });

    await t.test('2. Auth & RBAC enforcement (401/403/200)', async () => {
      const unauthReg = await apiRequest('/auth/register', {
        method: 'POST',
        body: { userName: 'unauth', password: '123456', fullName: 'X', role: 'Cashier' },
      });
      assert.equal(unauthReg.status, 401);

      const badLogin = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username: 'manager', password: 'wrongpassword' },
      });
      assert.equal(badLogin.status, 400);

      const mgrLogin = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username: 'manager', password: '123456' },
      });
      assert.equal(mgrLogin.status, 200);
      assert.ok(mgrLogin.data?.accessToken);
      managerToken = mgrLogin.data.accessToken;

      const letanLogin = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username: 'letan', password: '123456' },
      });
      assert.equal(letanLogin.status, 200);

      const forbiddenReg = await apiRequest('/auth/register', {
        method: 'POST',
        token: letanLogin.data.accessToken,
        body: { userName: 'blocked', password: '123456', fullName: 'Blocked', role: 'Cashier' },
      });
      assert.equal(forbiddenReg.status, 403);
    });

    await t.test('3. Full Booking + Hold Extension + POS Kitchen/ChargeToRoom + CheckOut + Revenue Report + Clean', async () => {
      const typesRes = await apiRequest('/rooms/types', { token: managerToken });
      assert.equal(typesRes.status, 200);
      assert.ok(typesRes.data.length > 0);
      const roomTypeId = typesRes.data[0].id;

      // Tạo phòng test riêng để không ảnh hưởng phòng mẫu
      const tempNum = `E2E-${Date.now().toString().slice(-4)}`;
      const createRoomRes = await apiRequest('/rooms', {
        method: 'POST',
        token: managerToken,
        body: { roomNumber: tempNum, floor: 9, roomTypeId, basePricePerNight: 1500000 },
      });
      assert.equal(createRoomRes.status, 201);
      createdRoomId = createRoomRes.data.id;

      // Đặt phòng mới
      const checkInDate = `${formatIsoDateOffset(0)}T00:00:00.000Z`;
      const checkOutDate = `${formatIsoDateOffset(2)}T00:00:00.000Z`;
      const bookingRes = await apiRequest('/bookings', {
        method: 'POST',
        token: managerToken,
        body: {
          roomId: createdRoomId,
          guestName: 'Khách Kiểm Thử E2E',
          guestPhone: '0909123456',
          checkInDate,
          checkOutDate,
        },
      });
      assert.equal(bookingRes.status, 201);
      const bookingId = bookingRes.data.id;

      // Chống đặt trùng lịch
      const overlapRes = await apiRequest('/bookings', {
        method: 'POST',
        token: managerToken,
        body: {
          roomId: createdRoomId,
          guestName: 'Khách Trùng Lịch',
          guestPhone: '0909654321',
          checkInDate,
          checkOutDate,
        },
      });
      assert.equal(overlapRes.status, 400);

      // Gia hạn giữ phòng tối đa 60 phút
      const hold30 = await apiRequest(`/bookings/${bookingId}/extend-hold`, {
        method: 'PUT',
        token: managerToken,
        body: { minutes: 30, note: 'E2E gia hạn 30p' },
      });
      assert.equal(hold30.status, 204);

      const holdOver60 = await apiRequest(`/bookings/${bookingId}/extend-hold`, {
        method: 'PUT',
        token: managerToken,
        body: { minutes: 45, note: 'Vượt quá 60p' },
      });
      assert.equal(holdOver60.status, 400);

      // Check-in
      const checkInRes = await apiRequest(`/bookings/${bookingId}/check-in`, {
        method: 'PUT',
        token: managerToken,
      });
      assert.equal(checkInRes.status, 204);

      // POS: Lấy menu -> Tạo đơn Cash -> Quy trình Bếp -> Tạo & Hủy đơn Cash 2 -> Treo bill phòng
      const menuRes = await apiRequest('/pos/menu', { token: managerToken });
      assert.equal(menuRes.status, 200);
      assert.ok(menuRes.data.length > 0);
      const dish = menuRes.data[0];

      const cashOrderRes = await apiRequest('/pos/orders', {
        method: 'POST',
        token: managerToken,
        body: {
          paymentMethod: 1,
          bookingId: null,
          roomNumber: null,
          tableNumber: 'Bàn E2E-01',
          guestName: 'Khách Nhà Hàng',
          note: 'Ít cay',
          discountAmount: 0,
          items: [{ menuItemId: dish.id, quantity: 2 }],
        },
      });
      assert.equal(cashOrderRes.status, 201);

      const prepRes = await apiRequest(`/pos/orders/${cashOrderRes.data.id}/status`, {
        method: 'PUT',
        token: managerToken,
        body: { status: 2 },
      });
      assert.equal(prepRes.status, 200);

      const cancelableOrder = await apiRequest('/pos/orders', {
        method: 'POST',
        token: managerToken,
        body: {
          paymentMethod: 1,
          bookingId: null,
          roomNumber: null,
          items: [{ menuItemId: dish.id, quantity: 1 }],
        },
      });
      assert.equal(cancelableOrder.status, 201);

      const cancelRes = await apiRequest(`/pos/orders/${cancelableOrder.data.id}/cancel`, {
        method: 'PUT',
        token: managerToken,
        body: { reason: 'E2E test hủy đơn tiền mặt' },
      });
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.data.status, 5);

      const roomOrderRes = await apiRequest('/pos/orders', {
        method: 'POST',
        token: managerToken,
        body: {
          paymentMethod: 2,
          bookingId,
          roomNumber: tempNum,
          tableNumber: 'Room Service',
          items: [{ menuItemId: dish.id, quantity: 1 }],
        },
      });
      assert.equal(roomOrderRes.status, 201);

      const posSummary = await apiRequest('/pos/summary', { token: managerToken });
      assert.equal(posSummary.status, 200);
      assert.ok(posSummary.data.totalOrders >= 3);

      // Check-out (tất toán bằng Tiền mặt) & kiểm tra Báo cáo Doanh thu
      const checkOutRes = await apiRequest(`/bookings/${bookingId}/check-out`, {
        method: 'PUT',
        token: managerToken,
        body: { additionalPosCharges: 50000, paymentMethod: 1 },
      });
      assert.equal(checkOutRes.status, 204);

      const todayVn = formatIsoDateOffset(0);
      const reportRes = await apiRequest(`/reports/revenue?from=${todayVn}&to=${todayVn}`, {
        token: managerToken,
      });
      assert.equal(reportRes.status, 200);
      const invoiceFound = reportRes.data?.invoices?.some((inv) => inv.bookingId === bookingId);
      assert.equal(invoiceFound, true);

      // Dọn phòng Clean (Dirty -> Available)
      const cleanRes = await apiRequest(`/rooms/${createdRoomId}/clean`, {
        method: 'PUT',
        token: managerToken,
      });
      assert.equal(cleanRes.status, 204);
    });

    await t.test('4. Public Booking Lookup, Hold Deadline & Self-Service Cancellation', async () => {
      const publicCheckIn = `${formatIsoDateOffset(5)}T00:00:00.000Z`;
      const publicCheckOut = `${formatIsoDateOffset(7)}T00:00:00.000Z`;
      const guestPhone = '0918889999';

      // 4.1 Tạo đơn đặt phòng công khai (ẩn danh -> khởi tạo trạng thái Pending = 1)
      const createPublicRes = await apiRequest('/bookings/public', {
        method: 'POST',
        body: {
          roomId: createdRoomId,
          guestName: 'Khách Tự Hủy E2E',
          guestPhone,
          checkInDate: publicCheckIn,
          checkOutDate: publicCheckOut,
        },
      });
      assert.equal(createPublicRes.status, 201);
      assert.equal(createPublicRes.data?.status, 1);
      const publicBookingId = createPublicRes.data?.id;
      assert.ok(publicBookingId);

      // 4.2 Tra cứu công khai theo ID + SĐT và xác minh checkInDeadlineUtc + maskedPhone
      const lookupRes = await apiRequest(
        `/bookings/public/lookup?code=${encodeURIComponent(publicBookingId)}&phone=${encodeURIComponent(guestPhone)}`
      );
      assert.equal(lookupRes.status, 200);
      assert.ok(lookupRes.data?.bookingCode);
      assert.ok(lookupRes.data?.checkInDeadlineUtc);
      assert.equal(Number.isNaN(new Date(lookupRes.data.checkInDeadlineUtc).getTime()), false);
      assert.notEqual(lookupRes.data?.maskedPhone, guestPhone);

      const bookingCode = lookupRes.data.bookingCode;

      // 4.3 Từ chối hủy khi nhập sai số điện thoại (404 Not Found không lộ thông tin mã đơn)
      const wrongPhoneCancelRes = await apiRequest('/bookings/public/cancel', {
        method: 'POST',
        body: {
          code: bookingCode,
          phone: '0900000000',
        },
      });
      assert.equal(wrongPhoneCancelRes.status, 404);

      // 4.4 Hủy thành công khi khớp mã đặt phòng + số điện thoại (200 OK, status = 5 Cancelled)
      const validCancelRes = await apiRequest('/bookings/public/cancel', {
        method: 'POST',
        body: {
          code: bookingCode,
          phone: guestPhone,
        },
      });
      assert.equal(validCancelRes.status, 200);
      assert.equal(validCancelRes.data?.status, 5);
      assert.equal(validCancelRes.data?.statusName, 'Cancelled');

      // 4.5 Từ chối hủy lặp lại trên đơn đã hủy (400 Bad Request)
      const duplicateCancelRes = await apiRequest('/bookings/public/cancel', {
        method: 'POST',
        body: {
          code: bookingCode,
          phone: guestPhone,
        },
      });
      assert.equal(duplicateCancelRes.status, 400);
    });

    await t.test('5. Public VietQR Pending Deposit -> Staff Verify -> Auto Confirm', async () => {
      const depCheckIn = `${formatIsoDateOffset(8)}T00:00:00.000Z`;
      const depCheckOut = `${formatIsoDateOffset(10)}T00:00:00.000Z`;
      const depPhone = '0917778888';

      const createRes = await apiRequest('/bookings/public', {
        method: 'POST',
        body: {
          roomId: createdRoomId,
          guestName: 'Khách Đặt Cọc VietQR E2E',
          guestPhone: depPhone,
          checkInDate: depCheckIn,
          checkOutDate: depCheckOut,
        },
      });
      assert.equal(createRes.status, 201);
      assert.equal(createRes.data?.status, 1);
      const depBookingId = createRes.data.id;
      const depCode = createRes.data.bookingCode;

      // Khách khai báo cọc -> PendingVerification (paidAmount = 0, pendingDepositAmount > 0)
      const depositRes = await apiRequest('/bookings/public/deposit', {
        method: 'POST',
        body: {
          code: depCode,
          phone: depPhone,
          amount: 900000,
          method: 4,
          transactionRef: 'E2E-QR-001',
        },
      });
      assert.equal(depositRes.status, 200);
      assert.equal(depositRes.data?.paidAmount, 0);
      assert.equal(depositRes.data?.pendingDepositAmount, 900000);

      // Chặn tự hủy online khi đang có giao dịch cọc chờ xác minh
      const blockedCancel = await apiRequest('/bookings/public/cancel', {
        method: 'POST',
        body: { code: depCode, phone: depPhone },
      });
      assert.equal(blockedCancel.status, 400);

      // Lễ tân xem Folio -> lấy paymentId -> Verify -> tự động Confirm (status = 2) & paidAmount = 900000
      const folioBefore = await apiRequest(`/bookings/${depBookingId}/folio`, { token: managerToken });
      assert.equal(folioBefore.status, 200);
      assert.equal(folioBefore.data?.payments?.length, 1);
      const paymentId = folioBefore.data.payments[0].id;
      assert.equal(folioBefore.data.payments[0].status, 2); // PendingVerification

      const verifyRes = await apiRequest(`/bookings/${depBookingId}/payments/${paymentId}/verify`, {
        method: 'PUT',
        token: managerToken,
      });
      assert.equal(verifyRes.status, 204);

      const folioAfter = await apiRequest(`/bookings/${depBookingId}/folio`, { token: managerToken });
      assert.equal(folioAfter.status, 200);
      assert.equal(folioAfter.data?.status, 2); // Confirmed
      assert.equal(folioAfter.data?.paidAmount, 900000);
      assert.equal(folioAfter.data?.pendingDepositAmount, 0);

      // Dọn đơn test để xóa phòng cuối bài test
      await apiRequest(`/bookings/${depBookingId}/cancel`, {
        method: 'PUT',
        token: managerToken,
      });
    });
  } finally {
    if (createdRoomId && managerToken) {
      await apiRequest(`/rooms/${createdRoomId}`, {
        method: 'DELETE',
        token: managerToken,
      }).catch(() => {});
    }
  }
});
