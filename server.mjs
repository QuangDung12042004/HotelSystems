import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_CLIENT_ROOT = path.resolve(__dirname, 'src/WebClient');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// ============================================================================
// In-Memory Data Store (replaces .NET 8 HotelService + FoodOrderService + SQL)
// ============================================================================

const ROOM_STATUS_NAME = {
  1: 'Available',
  2: 'Occupied',
  3: 'Dirty',
  4: 'Maintenance',
};

const BOOKING_STATUS_NAME = {
  1: 'Pending',
  2: 'Confirmed',
  3: 'CheckedIn',
  4: 'CheckedOut',
  5: 'Cancelled',
  6: 'NoShow',
};

const FOLIO_TYPE_NAME = {
  1: 'RoomCharge',
  2: 'PosCharge',
  3: 'Minibar',
  4: 'EarlyCheckIn',
  5: 'LateCheckOut',
  6: 'Discount',
  7: 'Tax',
  8: 'Adjustment',
};

const PAYMENT_METHOD_NAME = {
  1: 'Cash',
  2: 'BankTransfer',
  3: 'Card',
  4: 'VietQr',
};

const PAYMENT_TYPE_NAME = {
  1: 'Deposit',
  2: 'Settlement',
  3: 'Refund',
};

const PAYMENT_STATUS_NAME = {
  1: 'Verified',
  2: 'PendingVerification',
  3: 'Rejected',
};

const IDENTITY_TYPE_NAME = {
  1: 'Cccd',
  2: 'Passport',
};

const uid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const dayIso = (offsetDays = 0) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString();
};
const ymd = (dateInput) => {
  const d = new Date(dateInput);
  return d.toISOString().slice(0, 10);
};
const normalizePhone = (phone = '') => {
  const digits = String(phone).replace(/[^\d+]/g, '');
  if (digits.startsWith('+84')) return '0' + digits.slice(3);
  if (digits.startsWith('84') && digits.length >= 10) return '0' + digits.slice(2);
  return digits.replace(/\D/g, '');
};
const maskPhone = (phone = '') => {
  const clean = normalizePhone(phone);
  if (clean.length < 7) return clean;
  return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
};
const calcNights = (checkIn, checkOut) => {
  const diff = Math.round(
    (new Date(checkOut).setUTCHours(0, 0, 0, 0) - new Date(checkIn).setUTCHours(0, 0, 0, 0)) /
      86_400_000
  );
  return Math.max(1, diff);
};
const countWeekendNights = (checkIn, checkOut) => {
  const start = new Date(checkIn);
  start.setUTCHours(0, 0, 0, 0);
  const nights = calcNights(checkIn, checkOut);
  let weekend = 0;
  for (let i = 0; i < nights; i += 1) {
    const day = new Date(start.getTime() + i * 86_400_000).getUTCDay();
    if (day === 5 || day === 6) weekend += 1;
  }
  return weekend;
};
const datesOverlap = (startA, endA, startB, endB) => {
  const a1 = new Date(startA).setUTCHours(0, 0, 0, 0);
  const a2 = new Date(endA).setUTCHours(0, 0, 0, 0);
  const b1 = new Date(startB).setUTCHours(0, 0, 0, 0);
  const b2 = new Date(endB).setUTCHours(0, 0, 0, 0);
  return a1 < b2 && b1 < a2;
};

// Seed Staff Users
const staffUsers = [
  {
    id: 'user-admin-001',
    userName: 'admin',
    fullName: 'Nguyễn Minh Quân',
    role: 'Admin',
    password: '123456',
    isActive: true,
    createdAt: dayIso(-90),
  },
  {
    id: 'user-manager-001',
    userName: 'manager',
    fullName: 'Trần Bảo Châu',
    role: 'Manager',
    password: '123456',
    isActive: true,
    createdAt: dayIso(-80),
  },
  {
    id: 'user-letan-001',
    userName: 'letan',
    fullName: 'Lê Thảo Vy',
    role: 'Receptionist',
    password: '123456',
    isActive: true,
    createdAt: dayIso(-60),
  },
  {
    id: 'user-cashier-001',
    userName: 'thungan',
    fullName: 'Phạm Hoàng Nam',
    role: 'Cashier',
    password: '123456',
    isActive: true,
    createdAt: dayIso(-45),
  },
];

const activeSessions = new Map(); // token -> { type: 'staff'|'guest', id, role, fullName, userName }
const refreshTokens = new Map(); // refreshToken -> userId

const issueStaffTokens = (user) => {
  const accessToken = `asa-staff-${crypto.randomBytes(18).toString('hex')}`;
  const refreshToken = `asa-refresh-${crypto.randomBytes(18).toString('hex')}`;
  activeSessions.set(accessToken, {
    type: 'staff',
    id: user.id,
    userName: user.userName,
    fullName: user.fullName,
    role: user.role,
  });
  refreshTokens.set(refreshToken, user.id);
  return {
    userId: user.id,
    userName: user.userName,
    fullName: user.fullName,
    role: user.role,
    accessToken,
    refreshToken,
  };
};

// Seed Room Types (10 types matching DbInitializer)
const roomTypes = [
  { id: 'rt-gdn', code: 'GDN', name: 'Garden Retreat Deluxe', maxOccupancy: 2, defaultPricePerNight: 1200000 },
  { id: 'rt-dlx', code: 'DLX', name: 'Deluxe Ocean View', maxOccupancy: 2, defaultPricePerNight: 1450000 },
  { id: 'rt-str', code: 'STR', name: 'Stream Side Bungalow', maxOccupancy: 2, defaultPricePerNight: 1750000 },
  { id: 'rt-pol', code: 'POL', name: 'Infinity Pool Terrace', maxOccupancy: 2, defaultPricePerNight: 1950000 },
  { id: 'rt-ocn', code: 'OCN', name: 'Horizon Deluxe Suite', maxOccupancy: 2, defaultPricePerNight: 2150000 },
  { id: 'rt-vly', code: 'VLY', name: 'Misty Valley Premier', maxOccupancy: 3, defaultPricePerNight: 2350000 },
  { id: 'rt-zen', code: 'ZEN', name: 'Onsen Zen Sanctuary', maxOccupancy: 2, defaultPricePerNight: 2750000 },
  { id: 'rt-fam', code: 'FAM', name: 'Family Pine Residence', maxOccupancy: 4, defaultPricePerNight: 3200000 },
  { id: 'rt-sut', code: 'SUT', name: 'President VIP Suite', maxOccupancy: 4, defaultPricePerNight: 3800000 },
  { id: 'rt-pre', code: 'PRE', name: 'Presidential Forest Villa', maxOccupancy: 6, defaultPricePerNight: 6500000 },
];

// Seed 50 Rooms (floors 1..5 x 10 types = 101..510)
const rooms = [];
for (let floor = 1; floor <= 5; floor += 1) {
  roomTypes.forEach((rt, idx) => {
    const roomNumber = `${floor}${String(idx + 1).padStart(2, '0')}`;
    rooms.push({
      id: `room-${roomNumber}`,
      roomNumber,
      floor,
      roomTypeId: rt.id,
      basePricePerNight: rt.defaultPricePerNight + (floor - 1) * 100000,
      roomStatus: 1, // Available
      isDeleted: false,
    });
  });
}

// Mark a few rooms realistic statuses
const setRoomStatus = (num, status) => {
  const r = rooms.find((x) => x.roomNumber === num);
  if (r) r.roomStatus = status;
};
setRoomStatus('102', 2); // Occupied
setRoomStatus('209', 2); // Occupied
setRoomStatus('307', 2); // Occupied
setRoomStatus('104', 3); // Dirty
setRoomStatus('205', 3); // Dirty
setRoomStatus('401', 4); // Maintenance

// Seed Guests
const guests = [
  {
    id: 'guest-001',
    fullName: 'Nguyễn Hoàng Anh',
    phone: '0905123456',
    email: 'hoanganh.nguyen@example.com',
    identityType: 1,
    identityNumber: '048200012345',
    nationality: 'VN',
    dateOfBirth: '1992-05-14',
    isVip: true,
    notes: 'Ưu tiên tầng cao hướng rừng thông, không hút thuốc.',
    password: '123456',
    createdAt: dayIso(-40),
  },
  {
    id: 'guest-002',
    fullName: 'Trần Minh Thư',
    phone: '0918222333',
    email: 'minhthu.tran@example.com',
    identityType: 1,
    identityNumber: '079195008899',
    nationality: 'VN',
    dateOfBirth: '1995-09-21',
    isVip: false,
    notes: 'Đặt tiệc kỷ niệm tại phòng.',
    password: '123456',
    createdAt: dayIso(-25),
  },
  {
    id: 'guest-003',
    fullName: 'David Harrison',
    phone: '0987654321',
    email: 'd.harrison@example.com',
    identityType: 2,
    identityNumber: 'P88492011',
    nationality: 'UK',
    dateOfBirth: '1986-11-02',
    isVip: true,
    notes: 'Prefers late checkout and herbal tea.',
    password: '123456',
    createdAt: dayIso(-15),
  },
  {
    id: 'guest-004',
    fullName: 'Lê Ngọc Khánh',
    phone: '0933445566',
    email: 'khanh.le@example.com',
    identityType: 1,
    identityNumber: '001198004411',
    nationality: 'VN',
    dateOfBirth: '1998-03-10',
    isVip: false,
    notes: '',
    password: null,
    createdAt: dayIso(-5),
  },
];

// Seed Bookings with FolioItems & Payments
const bookings = [
  {
    id: 'bk-seed-001',
    bookingCode: `BK-${ymd(dayIso(0)).replace(/-/g, '')}-A102`,
    roomId: 'room-102',
    guestId: 'guest-001',
    guestName: 'Nguyễn Hoàng Anh',
    guestPhone: '0905123456',
    guestEmail: 'hoanganh.nguyen@example.com',
    adults: 2,
    children: 0,
    specialRequests: 'Chuẩn bị trà thảo mộc lúc nhận phòng',
    checkInDate: dayIso(-1),
    checkOutDate: dayIso(2),
    pricePerNight: 1450000,
    status: 3, // CheckedIn
    createdAt: dayIso(-2),
    checkInDeadlineUtc: new Date(Date.now() + 3 * 3600_000).toISOString(),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: null,
    folioItems: [
      {
        id: uid(),
        type: 1,
        description: 'Tiền phòng P.102 (3 đêm)',
        amount: 4350000,
        referenceCode: 'ROOM',
        createdBy: 'letan',
        createdAt: dayIso(-1),
      },
      {
        id: uid(),
        type: 6,
        description: 'Ưu đãi thành viên VIP (10%)',
        amount: -435000,
        referenceCode: 'VIP10',
        createdBy: 'system',
        createdAt: dayIso(-1),
      },
      {
        id: uid(),
        type: 2,
        description: 'POS-SEED-001 — Tôm Hùm Nướng & Cocktail',
        amount: 845000,
        referenceCode: 'POS-SEED-001',
        createdBy: 'thungan',
        createdAt: nowIso(),
      },
    ],
    payments: [
      {
        id: uid(),
        amount: 2000000,
        method: 4,
        type: 1,
        status: 1,
        transactionRef: 'TPB992011',
        note: 'Đặt cọc VietQR',
        recordedBy: 'letan',
        paidAtUtc: dayIso(-1),
        verifiedBy: 'letan',
        verifiedAtUtc: dayIso(-1),
      },
    ],
  },
  {
    id: 'bk-seed-002',
    bookingCode: `BK-${ymd(dayIso(0)).replace(/-/g, '')}-B209`,
    roomId: 'room-209',
    guestId: 'guest-003',
    guestName: 'David Harrison',
    guestPhone: '0987654321',
    guestEmail: 'd.harrison@example.com',
    adults: 2,
    children: 1,
    specialRequests: 'Extra baby cot',
    checkInDate: dayIso(0),
    checkOutDate: dayIso(3),
    pricePerNight: 3900000,
    status: 3, // CheckedIn
    createdAt: dayIso(-3),
    checkInDeadlineUtc: new Date(Date.now() + 5 * 3600_000).toISOString(),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: null,
    folioItems: [
      {
        id: uid(),
        type: 1,
        description: 'Tiền phòng P.209 (3 đêm)',
        amount: 11700000,
        referenceCode: 'ROOM',
        createdBy: 'manager',
        createdAt: dayIso(0),
      },
      {
        id: uid(),
        type: 6,
        description: 'Ưu đãi thành viên VIP (10%)',
        amount: -1170000,
        referenceCode: 'VIP10',
        createdBy: 'system',
        createdAt: dayIso(0),
      },
    ],
    payments: [
      {
        id: uid(),
        amount: 5000000,
        method: 3,
        type: 1,
        status: 1,
        transactionRef: 'VISA-4412',
        note: 'Cọc thẻ Visa tại quầy',
        recordedBy: 'letan',
        paidAtUtc: dayIso(0),
        verifiedBy: 'letan',
        verifiedAtUtc: dayIso(0),
      },
    ],
  },
  {
    id: 'bk-seed-003',
    bookingCode: `BK-${ymd(dayIso(0)).replace(/-/g, '')}-C307`,
    roomId: 'room-307',
    guestId: 'guest-002',
    guestName: 'Trần Minh Thư',
    guestPhone: '0918222333',
    guestEmail: 'minhthu.tran@example.com',
    adults: 2,
    children: 0,
    specialRequests: 'Bồn tắm khoáng nóng Onsen chuẩn bị sẵn 19h',
    checkInDate: dayIso(0),
    checkOutDate: dayIso(2),
    pricePerNight: 2950000,
    status: 3, // CheckedIn
    createdAt: dayIso(-1),
    checkInDeadlineUtc: new Date(Date.now() + 4 * 3600_000).toISOString(),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: null,
    folioItems: [
      {
        id: uid(),
        type: 1,
        description: 'Tiền phòng P.307 (2 đêm)',
        amount: 5900000,
        referenceCode: 'ROOM',
        createdBy: 'letan',
        createdAt: dayIso(0),
      },
    ],
    payments: [],
  },
  {
    id: 'bk-seed-004',
    bookingCode: `BK-${ymd(dayIso(0)).replace(/-/g, '')}-D408`,
    roomId: 'room-408',
    guestId: 'guest-004',
    guestName: 'Lê Ngọc Khánh',
    guestPhone: '0933445566',
    guestEmail: 'khanh.le@example.com',
    adults: 3,
    children: 1,
    specialRequests: 'Đặt online, chờ đối soát cọc VietQR',
    checkInDate: dayIso(1),
    checkOutDate: dayIso(3),
    pricePerNight: 3500000,
    status: 1, // Pending
    createdAt: nowIso(),
    checkInDeadlineUtc: new Date(Date.now() + 60 * 60_000).toISOString(),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: null,
    folioItems: [
      {
        id: uid(),
        type: 1,
        description: 'Tiền phòng P.408 (2 đêm)',
        amount: 7000000,
        referenceCode: 'ROOM',
        createdBy: 'online',
        createdAt: nowIso(),
      },
    ],
    payments: [
      {
        id: uid(),
        amount: 2100000,
        method: 4,
        type: 1,
        status: 2, // PendingVerification
        transactionRef: 'VIETQR-PENDING-01',
        note: 'Khách khai báo chuyển cọc 30% qua VietQR',
        recordedBy: 'guest-portal',
        paidAtUtc: nowIso(),
        verifiedBy: null,
        verifiedAtUtc: null,
      },
    ],
  },
  {
    id: 'bk-seed-005',
    bookingCode: `BK-${ymd(dayIso(-2)).replace(/-/g, '')}-E101`,
    roomId: 'room-101',
    guestId: 'guest-001',
    guestName: 'Nguyễn Hoàng Anh',
    guestPhone: '0905123456',
    guestEmail: 'hoanganh.nguyen@example.com',
    adults: 2,
    children: 0,
    specialRequests: null,
    checkInDate: dayIso(-3),
    checkOutDate: dayIso(-1),
    pricePerNight: 1200000,
    status: 4, // CheckedOut
    createdAt: dayIso(-4),
    checkInDeadlineUtc: dayIso(-3),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: dayIso(-1),
    folioItems: [
      {
        id: uid(),
        type: 1,
        description: 'Tiền phòng P.101 (2 đêm)',
        amount: 2400000,
        referenceCode: 'ROOM',
        createdBy: 'letan',
        createdAt: dayIso(-3),
      },
      {
        id: uid(),
        type: 2,
        description: 'Phở Bò Đặc Biệt & Trà thảo mộc',
        amount: 260000,
        referenceCode: 'POS-HIST-01',
        createdBy: 'thungan',
        createdAt: dayIso(-2),
      },
    ],
    payments: [
      {
        id: uid(),
        amount: 2660000,
        method: 2,
        type: 2,
        status: 1,
        transactionRef: 'SETTLE-101',
        note: 'Thanh toán đủ khi trả phòng',
        recordedBy: 'letan',
        paidAtUtc: dayIso(-1),
        verifiedBy: 'letan',
        verifiedAtUtc: dayIso(-1),
      },
    ],
  },
];

// Seed Promo Codes
const promoCodes = [
  {
    id: 'promo-asa10',
    code: 'ASA10',
    description: 'Giảm 10% giá phòng (tối đa 1.000.000đ) cho khách đặt trực tuyến',
    discountType: 1, // Percent
    discountValue: 10,
    maxDiscountAmount: 1000000,
    minOrderAmount: 1000000,
    validFromUtc: dayIso(-30),
    validToUtc: dayIso(180),
    maxUses: 200,
    currentUses: 12,
    isActive: true,
    createdAt: dayIso(-30),
  },
  {
    id: 'promo-welcome',
    code: 'WELCOME200K',
    description: 'Ưu đãi chào đón 200.000đ cho đơn đặt phòng từ 1.500.000đ',
    discountType: 2, // FixedAmount
    discountValue: 200000,
    maxDiscountAmount: null,
    minOrderAmount: 1500000,
    validFromUtc: dayIso(-30),
    validToUtc: dayIso(180),
    maxUses: 100,
    currentUses: 5,
    isActive: true,
    createdAt: dayIso(-30),
  },
];

// Seed POS Menu
const menuItems = [
  {
    id: 'menu-1',
    code: 'KV-01',
    name: 'Gỏi Cuốn Tôm Thịt Hữu Cơ',
    category: 'Khai vị',
    description: 'Tôm sú tươi cuốn cùng rau mầm Đà Lạt và nước chấm đậu phộng rang thủ công.',
    price: 95000,
    isAvailable: true,
  },
  {
    id: 'menu-2',
    code: 'KV-02',
    name: 'Súp Bào Ngư Hải Sâm',
    category: 'Khai vị',
    description: 'Nước dùng gà hầm 12 giờ thanh ngọt cùng bào ngư non và nấm đông cô.',
    price: 185000,
    isAvailable: true,
  },
  {
    id: 'menu-3',
    code: 'PHO-01',
    name: 'Phở Bò Đặc Biệt',
    category: 'Món chính',
    description: 'Nước dùng xương ống ninh 24 giờ, thịt bò thăn mềm và thảo mộc truyền thống.',
    price: 85000,
    isAvailable: true,
  },
  {
    id: 'menu-4',
    code: 'COM-01',
    name: 'Cơm Chiên Hải Sản',
    category: 'Món chính',
    description: 'Cơm hạt tơi vàng ươm đảo chảo lửa lớn cùng tôm sú, mực ống và trứng cá chuồn.',
    price: 120000,
    isAvailable: true,
  },
  {
    id: 'menu-5',
    code: 'HS-01',
    name: 'Tôm Hùm Nướng Bơ Tỏi Mỹ Khê',
    category: 'Hải sản',
    description: 'Tôm hùm bông đánh bắt trong ngày nướng bơ Pháp, tỏi phi vàng và tiêu xanh Phú Quốc.',
    price: 680000,
    isAvailable: true,
  },
  {
    id: 'menu-6',
    code: 'HS-02',
    name: 'Cá Hồi Na Uy Áp Chảo Sốt Chanh Dây',
    category: 'Hải sản',
    description: 'Phi lê cá hồi áp chảo da giòn ăn kèm măng tây nướng và sốt chanh dây sánh mịn.',
    price: 320000,
    isAvailable: true,
  },
  {
    id: 'menu-7',
    code: 'DRK-03',
    name: 'Cocktail ASA Sunset Signature',
    category: 'Đồ uống',
    description: 'Rượu Rum ủ gỗ sồi hòa quyện chanh dây, xoài chín và hương thảo tươi.',
    price: 165000,
    isAvailable: true,
  },
  {
    id: 'menu-8',
    code: 'TM-01',
    name: 'Bánh Mousse Xoài Cát Hòa Lộc',
    category: 'Tráng miệng',
    description: 'Lớp mousse mịn tan làm từ xoài chín mọng kết hợp cốt bánh hạnh nhân.',
    price: 90000,
    isAvailable: true,
  },
];

// Seed POS Orders
const posOrders = [
  {
    id: 'pos-ord-001',
    orderCode: 'POS-SEED-001',
    bookingId: 'bk-seed-001',
    roomNumber: '102',
    tableNumber: 'Bàn Rừng 03',
    guestName: 'Nguyễn Hoàng Anh',
    note: 'Ít tiêu, phục vụ kèm rượu vang trắng',
    paymentMethod: 2, // ChargeToRoom
    status: 4, // Completed
    subTotal: 845000,
    discountAmount: 0,
    totalAmount: 845000,
    syncStatus: 1, // Published
    cancelReason: null,
    createdBy: 'thungan',
    createdAt: nowIso(),
    updatedAt: nowIso(),
    items: [
      {
        id: uid(),
        posOrderId: 'pos-ord-001',
        menuItemId: 'menu-5',
        menuItemName: 'Tôm Hùm Nướng Bơ Tỏi Mỹ Khê',
        unitPrice: 680000,
        quantity: 1,
      },
      {
        id: uid(),
        posOrderId: 'pos-ord-001',
        menuItemId: 'menu-7',
        menuItemName: 'Cocktail ASA Sunset Signature',
        unitPrice: 165000,
        quantity: 1,
      },
    ],
  },
];

// Seed Audit Logs & Email Queue
const auditLogs = [
  {
    id: uid(),
    actorName: 'Nguyễn Minh Quân',
    actorRole: 'Admin',
    action: 'SystemSeeded',
    entityType: 'System',
    entityId: 'ASA-PMS',
    summary: 'Khởi tạo dữ liệu mẫu ASA Grand Forest Sanctuary (50 phòng, 10 hạng phòng, POS & CRM).',
    metadataJson: null,
    occurredAtUtc: dayIso(-1),
  },
];

const emailRecords = [
  {
    timestampUtc: nowIso(),
    toEmail: 'hoanganh.nguyen@example.com',
    subject: 'Xác nhận đặt phòng ASA Grand Forest Sanctuary',
    status: 'Preview',
    error: null,
  },
];

// ============================================================================
// Helper Computations
// ============================================================================

const addAudit = (req, action, entityType, entityId, summary, metadata = null) => {
  const actor = req.sessionUser || { fullName: 'Hệ thống', role: 'System' };
  auditLogs.unshift({
    id: uid(),
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    entityType,
    entityId: String(entityId),
    summary,
    metadataJson: metadata ? JSON.stringify(metadata) : null,
    occurredAtUtc: nowIso(),
  });
};

const computeBookingTotals = (bk) => {
  const posCharges = bk.folioItems
    .filter((i) => i.type === 2)
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const totalAmount = Math.max(
    0,
    bk.folioItems.reduce((sum, i) => sum + Number(i.amount || 0), 0)
  );
  const paidAmount = bk.payments
    .filter((p) => p.status === 1)
    .reduce((sum, p) => sum + (p.type === 3 ? -Number(p.amount) : Number(p.amount)), 0);
  const pendingDepositAmount = bk.payments
    .filter((p) => p.status === 2)
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const balanceDue = Math.max(0, totalAmount - paidAmount);
  return { posCharges, totalAmount, paidAmount, pendingDepositAmount, balanceDue };
};

const getRoomWithType = (roomId) => {
  const room = rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const rt = roomTypes.find((t) => t.id === room.roomTypeId);
  return { room, rt };
};

const toBookingSummary = (bk) => {
  const info = getRoomWithType(bk.roomId);
  const guest = guests.find((g) => g.id === bk.guestId);
  const totals = computeBookingTotals(bk);
  return {
    id: bk.id,
    bookingCode: bk.bookingCode,
    roomId: bk.roomId,
    roomNumber: info?.room.roomNumber ?? '---',
    floor: info?.room.floor ?? 1,
    roomTypeName: info?.rt?.name ?? 'Deluxe',
    guestId: bk.guestId,
    guestName: bk.guestName,
    guestPhone: bk.guestPhone,
    guestEmail: bk.guestEmail,
    guestIdentityType: guest?.identityType ?? null,
    guestIdentityNumber: guest?.identityNumber ?? null,
    guestNationality: guest?.nationality ?? 'VN',
    guestIsVip: Boolean(guest?.isVip),
    adults: bk.adults,
    children: bk.children,
    specialRequests: bk.specialRequests,
    checkInDate: bk.checkInDate,
    checkOutDate: bk.checkOutDate,
    pricePerNight: bk.pricePerNight,
    posCharges: totals.posCharges,
    totalAmount: totals.totalAmount,
    paidAmount: totals.paidAmount,
    pendingDepositAmount: totals.pendingDepositAmount,
    balanceDue: totals.balanceDue,
    status: bk.status,
    statusName: BOOKING_STATUS_NAME[bk.status] ?? 'Pending',
    createdAt: bk.createdAt,
    checkInDeadlineUtc: bk.checkInDeadlineUtc,
    holdExtensionMinutes: bk.holdExtensionMinutes,
    holdNote: bk.holdNote,
  };
};

const toPublicLookup = (bk) => {
  const s = toBookingSummary(bk);
  return {
    id: s.id,
    bookingCode: s.bookingCode,
    roomNumber: s.roomNumber,
    roomTypeName: s.roomTypeName,
    guestName: s.guestName,
    maskedPhone: maskPhone(s.guestPhone),
    checkInDate: s.checkInDate,
    checkOutDate: s.checkOutDate,
    pricePerNight: s.pricePerNight,
    posCharges: s.posCharges,
    totalAmount: s.totalAmount,
    paidAmount: s.paidAmount,
    pendingDepositAmount: s.pendingDepositAmount,
    balanceDue: s.balanceDue,
    status: s.status,
    statusName: s.statusName,
    createdAt: s.createdAt,
    checkInDeadlineUtc: s.checkInDeadlineUtc,
    holdExtensionMinutes: s.holdExtensionMinutes,
    holdNote: s.holdNote,
  };
};

const toBookingFolio = (bk) => {
  const s = toBookingSummary(bk);
  return {
    bookingId: bk.id,
    bookingCode: bk.bookingCode,
    roomNumber: s.roomNumber,
    roomTypeName: s.roomTypeName,
    guestName: bk.guestName,
    guestPhone: bk.guestPhone,
    status: bk.status,
    statusName: s.statusName,
    checkInDate: bk.checkInDate,
    checkOutDate: bk.checkOutDate,
    totalAmount: s.totalAmount,
    paidAmount: s.paidAmount,
    pendingDepositAmount: s.pendingDepositAmount,
    balanceDue: s.balanceDue,
    items: bk.folioItems.map((i) => ({
      ...i,
      typeName: FOLIO_TYPE_NAME[i.type] ?? 'Adjustment',
    })),
    payments: bk.payments.map((p) => ({
      ...p,
      methodName: PAYMENT_METHOD_NAME[p.method] ?? 'Cash',
      typeName: PAYMENT_TYPE_NAME[p.type] ?? 'Settlement',
      statusName: PAYMENT_STATUS_NAME[p.status] ?? 'Verified',
    })),
  };
};

const calculateStayQuote = ({ roomId, checkIn, checkOut, isVip = false, promoCode = '' }) => {
  const info = getRoomWithType(roomId);
  if (!info) return null;
  const totalNights = calcNights(checkIn, checkOut);
  const weekendNights = countWeekendNights(checkIn, checkOut);
  const basePricePerNight = info.room.basePricePerNight;
  const baseRoomTotal = basePricePerNight * totalNights;
  const weekendSurchargePercent = 15;
  const weekendSurchargeAmount = Math.round(basePricePerNight * 0.15 * weekendNights);
  const roomSubTotal = baseRoomTotal + weekendSurchargeAmount;
  const vipDiscountAmount = isVip ? Math.round(baseRoomTotal * 0.1) : 0;

  let promoDiscountAmount = 0;
  let appliedPromoCode = null;
  let promoMessage = null;
  const code = String(promoCode || '').trim().toUpperCase();
  if (code) {
    const promo = promoCodes.find((p) => p.code.toUpperCase() === code);
    if (!promo || !promo.isActive) {
      promoMessage = `Mã giảm giá "${code}" không tồn tại hoặc đã ngừng áp dụng.`;
    } else if (promo.currentUses >= promo.maxUses) {
      promoMessage = `Mã "${code}" đã hết lượt sử dụng.`;
    } else if (roomSubTotal < promo.minOrderAmount) {
      promoMessage = `Đơn tối thiểu ${promo.minOrderAmount.toLocaleString('vi-VN')}đ mới áp dụng được mã "${code}".`;
    } else {
      appliedPromoCode = promo.code;
      if (promo.discountType === 1) {
        promoDiscountAmount = Math.round((roomSubTotal * promo.discountValue) / 100);
        if (promo.maxDiscountAmount) {
          promoDiscountAmount = Math.min(promoDiscountAmount, promo.maxDiscountAmount);
        }
      } else {
        promoDiscountAmount = promo.discountValue;
      }
      promoMessage = `Đã áp dụng mã ${promo.code}: giảm ${promoDiscountAmount.toLocaleString('vi-VN')}đ.`;
    }
  }

  const finalTotal = Math.max(0, roomSubTotal - vipDiscountAmount - promoDiscountAmount);
  return {
    roomId: info.room.id,
    roomNumber: info.room.roomNumber,
    totalNights,
    weekendNights,
    basePricePerNight,
    baseRoomTotal,
    weekendSurchargePercent,
    weekendSurchargeAmount,
    roomSubTotal,
    vipDiscountAmount,
    promoCode: appliedPromoCode,
    promoDiscountAmount,
    promoMessage,
    finalTotal,
  };
};

// ============================================================================
// Express App & API Routes
// ============================================================================

const app = express();
app.use(express.json({ limit: '2mb' }));

// Attach session user if Bearer token is present
app.use('/api', (req, _res, next) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token && activeSessions.has(token)) {
    req.sessionUser = activeSessions.get(token);
  }
  next();
});

const requireStaff = (req, res, next) => {
  if (!req.sessionUser || req.sessionUser.type !== 'staff') {
    return res.status(401).json({ message: 'Vui lòng đăng nhập tài khoản nhân viên.' });
  }
  next();
};

const api = express.Router();

// --- AUTH ---
api.post('/auth/login', (req, res) => {
  const uname = String(req.body?.username || req.body?.userName || '').trim().toLowerCase();
  const pwd = String(req.body?.password || '');
  const user = staffUsers.find((u) => u.userName.toLowerCase() === uname);
  if (!user || user.password !== pwd) {
    return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
  }
  if (!user.isActive) {
    return res.status(403).json({ message: 'Tài khoản này đã bị vô hiệu hóa.' });
  }
  return res.json(issueStaffTokens(user));
});

api.post('/auth/refresh', (req, res) => {
  const rt = String(req.body?.refreshToken || '');
  const userId = refreshTokens.get(rt);
  if (!userId) return res.status(401).json({ message: 'Refresh token không hợp lệ.' });
  const user = staffUsers.find((u) => u.id === userId && u.isActive);
  if (!user) return res.status(401).json({ message: 'Tài khoản không khả dụng.' });
  refreshTokens.delete(rt);
  return res.json(issueStaffTokens(user));
});

api.post('/auth/logout', (_req, res) => res.json({ message: 'Đã đăng xuất.' }));
api.post('/auth/logout-all', requireStaff, (req, res) => {
  for (const [tok, sess] of activeSessions.entries()) {
    if (sess.id === req.sessionUser.id) activeSessions.delete(tok);
  }
  res.json({ message: 'Đã thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị.' });
});

api.post('/auth/register', requireStaff, (req, res) => {
  const userName = String(req.body?.userName || '').trim().toLowerCase();
  const fullName = String(req.body?.fullName || '').trim();
  const password = String(req.body?.password || '');
  const role = String(req.body?.role || 'Receptionist');
  if (!userName || !fullName || password.length < 6) {
    return res.status(400).json({ message: 'Thông tin tài khoản không hợp lệ.' });
  }
  if (role === 'Admin' && req.sessionUser.role !== 'Admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới được phép tạo tài khoản Admin.' });
  }
  if (staffUsers.some((u) => u.userName === userName)) {
    return res.status(409).json({ message: `Tên đăng nhập "${userName}" đã tồn tại.` });
  }
  const created = { id: uid(), userName, fullName, role, password, isActive: true, createdAt: nowIso() };
  staffUsers.push(created);
  addAudit(req, 'StaffRegistered', 'AppUser', created.id, `Tạo nhân viên @${userName} (${role})`);
  res.status(201).json({ userId: created.id });
});

api.put('/auth/change-password', requireStaff, (req, res) => {
  const user = staffUsers.find((u) => u.id === req.sessionUser.id);
  if (!user || user.password !== req.body?.currentPassword) {
    return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
  }
  user.password = String(req.body?.newPassword || user.password);
  addAudit(req, 'PasswordChanged', 'AppUser', user.id, `Đổi mật khẩu tài khoản @${user.userName}`);
  res.status(204).end();
});

api.get('/auth/email-status', requireStaff, (_req, res) => {
  res.json({
    isSmtpConfigured: false,
    smtpHost: null,
    fromAddress: 'concierge@asagrand.vn',
    recentEmails: emailRecords.slice(0, 30),
  });
});

api.post('/auth/test-email', requireStaff, (req, res) => {
  const toEmail = String(req.body?.toEmail || 'guest@example.com');
  emailRecords.unshift({
    timestampUtc: nowIso(),
    toEmail,
    subject: '[ASA Grand] Email kiểm thử hệ thống',
    status: 'Preview',
    error: null,
  });
  res.json({
    isSmtpConfigured: false,
    message: `Đã ghi nhận email kiểm thử tới ${toEmail} (chế độ Preview).`,
  });
});

// --- ROOMS ---
api.get('/rooms/public', (req, res) => {
  const { checkIn, checkOut } = req.query;
  const activeRooms = rooms.filter((r) => !r.isDeleted);
  const result = activeRooms.map((r) => {
    const rt = roomTypes.find((t) => t.id === r.roomTypeId);
    let isAvailableForDates = r.roomStatus !== 4;
    if (checkIn && checkOut) {
      const conflict = bookings.some(
        (b) =>
          b.roomId === r.id &&
          [1, 2, 3].includes(b.status) &&
          datesOverlap(checkIn, checkOut, b.checkInDate, b.checkOutDate)
      );
      if (conflict) isAvailableForDates = false;
    }
    return {
      roomId: r.id,
      roomNumber: r.roomNumber,
      floor: r.floor,
      basePricePerNight: r.basePricePerNight,
      roomStatus: r.roomStatus,
      roomStatusName: ROOM_STATUS_NAME[r.roomStatus] ?? 'Available',
      roomTypeId: r.roomTypeId,
      roomTypeCode: rt?.code ?? 'DLX',
      roomTypeName: rt?.name ?? 'Deluxe',
      maxOccupancy: rt?.maxOccupancy ?? 2,
      isAvailableForDates,
      isDemoFallback: false,
    };
  });
  res.json(result);
});

api.get('/rooms/types', (_req, res) => res.json(roomTypes));

api.post('/rooms/types', requireStaff, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const name = String(req.body?.name || '').trim();
  if (!code || !name) return res.status(400).json({ message: 'Vui lòng nhập mã và tên hạng phòng.' });
  if (roomTypes.some((t) => t.code === code)) {
    return res.status(409).json({ message: `Mã hạng phòng ${code} đã tồn tại.` });
  }
  const created = {
    id: uid(),
    code,
    name,
    maxOccupancy: Number(req.body?.maxOccupancy) || 2,
    defaultPricePerNight: Number(req.body?.defaultPricePerNight) || 1500000,
  };
  roomTypes.push(created);
  addAudit(req, 'RoomTypeCreated', 'RoomType', created.id, `Tạo hạng phòng ${code} — ${name}`);
  res.status(201).json({ id: created.id });
});

api.put('/rooms/types/:id', requireStaff, (req, res) => {
  const rt = roomTypes.find((t) => t.id === req.params.id);
  if (!rt) return res.status(404).json({ message: 'Không tìm thấy hạng phòng.' });
  rt.name = String(req.body?.name || rt.name).trim();
  rt.maxOccupancy = Number(req.body?.maxOccupancy) || rt.maxOccupancy;
  rt.defaultPricePerNight = Number(req.body?.defaultPricePerNight) || rt.defaultPricePerNight;
  addAudit(req, 'RoomTypeUpdated', 'RoomType', rt.id, `Cập nhật hạng phòng ${rt.code}`);
  res.status(204).end();
});

api.get('/rooms/rack', requireStaff, (req, res) => {
  const floorFilter = req.query.floor ? Number(req.query.floor) : null;
  const statusFilter = req.query.status ? Number(req.query.status) : null;
  const list = rooms
    .filter((r) => !r.isDeleted)
    .filter((r) => (floorFilter !== null ? r.floor === floorFilter : true))
    .filter((r) => (statusFilter !== null ? r.roomStatus === statusFilter : true))
    .map((r) => {
      const rt = roomTypes.find((t) => t.id === r.roomTypeId);
      const activeBooking = bookings.find((b) => b.roomId === r.id && b.status === 3);
      const totals = activeBooking ? computeBookingTotals(activeBooking) : null;
      return {
        roomId: r.id,
        roomNumber: r.roomNumber,
        floor: r.floor,
        basePricePerNight: r.basePricePerNight,
        roomStatus: r.roomStatus,
        roomStatusName: ROOM_STATUS_NAME[r.roomStatus] ?? 'Available',
        roomTypeId: r.roomTypeId,
        roomTypeCode: rt?.code ?? 'DLX',
        roomTypeName: rt?.name ?? 'Deluxe',
        maxOccupancy: rt?.maxOccupancy ?? 2,
        currentBookingId: activeBooking?.id ?? null,
        currentBookingCode: activeBooking?.bookingCode ?? null,
        currentGuestName: activeBooking?.guestName ?? null,
        checkInDate: activeBooking?.checkInDate ?? null,
        checkOutDate: activeBooking?.checkOutDate ?? null,
        currentPosCharges: totals?.posCharges ?? 0,
        currentTotalAmount: totals?.totalAmount ?? 0,
      };
    });
  res.json(list);
});

api.post('/rooms', requireStaff, (req, res) => {
  const roomNumber = String(req.body?.roomNumber || '').trim();
  if (!roomNumber) return res.status(400).json({ message: 'Vui lòng nhập số phòng.' });
  if (rooms.some((r) => !r.isDeleted && r.roomNumber === roomNumber)) {
    return res.status(409).json({ message: `Phòng P.${roomNumber} đã tồn tại.` });
  }
  const created = {
    id: uid(),
    roomNumber,
    floor: Number(req.body?.floor) || 1,
    roomTypeId: String(req.body?.roomTypeId || roomTypes[0].id),
    basePricePerNight: Number(req.body?.basePricePerNight) || 1500000,
    roomStatus: 1,
    isDeleted: false,
  };
  rooms.push(created);
  addAudit(req, 'RoomCreated', 'Room', created.id, `Tạo phòng P.${roomNumber}`);
  res.status(201).json({ id: created.id });
});

api.put('/rooms/:id', requireStaff, (req, res) => {
  const r = rooms.find((x) => x.id === req.params.id && !x.isDeleted);
  if (!r) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
  r.roomTypeId = req.body?.roomTypeId || r.roomTypeId;
  r.floor = Number(req.body?.floor) || r.floor;
  r.basePricePerNight = Number(req.body?.basePricePerNight) || r.basePricePerNight;
  addAudit(req, 'RoomUpdated', 'Room', r.id, `Cập nhật phòng P.${r.roomNumber}`);
  res.status(204).end();
});

api.delete('/rooms/:id', requireStaff, (req, res) => {
  const r = rooms.find((x) => x.id === req.params.id && !x.isDeleted);
  if (!r) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
  if (r.roomStatus === 2) {
    return res.status(400).json({ message: 'Không thể xóa phòng đang có khách lưu trú.' });
  }
  r.isDeleted = true;
  addAudit(req, 'RoomDeleted', 'Room', r.id, `Xóa mềm phòng P.${r.roomNumber}`);
  res.status(204).end();
});

api.put('/rooms/:id/clean', requireStaff, (req, res) => {
  const r = rooms.find((x) => x.id === req.params.id && !x.isDeleted);
  if (!r) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
  r.roomStatus = 1;
  addAudit(req, 'RoomCleaned', 'Room', r.id, `Xác nhận dọn sạch phòng P.${r.roomNumber}`);
  res.status(204).end();
});

api.put('/rooms/:id/maintenance', requireStaff, (req, res) => {
  const r = rooms.find((x) => x.id === req.params.id && !x.isDeleted);
  if (!r) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
  if (r.roomStatus === 2) {
    return res.status(400).json({ message: 'Không thể bảo trì phòng đang có khách.' });
  }
  r.roomStatus = req.body?.enableMaintenance ? 4 : 3;
  addAudit(
    req,
    'RoomMaintenanceToggled',
    'Room',
    r.id,
    req.body?.enableMaintenance ? `Đưa P.${r.roomNumber} vào bảo trì` : `Mở lại P.${r.roomNumber} (Chờ dọn)`
  );
  res.status(204).end();
});

// --- BOOKINGS ---
const upsertGuestByPhone = ({ fullName, phone, email }) => {
  const norm = normalizePhone(phone);
  let guest = guests.find((g) => normalizePhone(g.phone) === norm);
  if (!guest) {
    guest = {
      id: uid(),
      fullName: fullName.trim(),
      phone: norm,
      email: email || null,
      identityType: null,
      identityNumber: null,
      nationality: 'VN',
      dateOfBirth: null,
      isVip: false,
      notes: '',
      password: null,
      createdAt: nowIso(),
    };
    guests.unshift(guest);
  }
  return guest;
};

const createBookingRecord = (req, body, isPublic) => {
  const info = getRoomWithType(body.roomId);
  if (!info || info.room.isDeleted) {
    return { error: { status: 404, message: 'Không tìm thấy phòng yêu cầu.' } };
  }
  if (info.room.roomStatus === 4) {
    return { error: { status: 400, message: `Phòng P.${info.room.roomNumber} đang bảo trì.` } };
  }
  const conflict = bookings.some(
    (b) =>
      b.roomId === info.room.id &&
      [1, 2, 3].includes(b.status) &&
      datesOverlap(body.checkInDate, body.checkOutDate, b.checkInDate, b.checkOutDate)
  );
  if (conflict) {
    return { error: { status: 409, message: `Phòng P.${info.room.roomNumber} đã có lịch đặt trong khoảng ngày này.` } };
  }

  const guest = upsertGuestByPhone({
    fullName: body.guestName || 'Khách hàng',
    phone: body.guestPhone || '',
    email: body.guestEmail,
  });

  const quote = calculateStayQuote({
    roomId: info.room.id,
    checkIn: body.checkInDate,
    checkOut: body.checkOutDate,
    isVip: guest.isVip,
    promoCode: body.promoCode || '',
  });

  const codeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const bookingCode = `BK-${ymd(nowIso()).replace(/-/g, '')}-${codeSuffix}`;
  const folioItems = [
    {
      id: uid(),
      type: 1,
      description: `Tiền phòng P.${info.room.roomNumber} (${quote.totalNights} đêm)`,
      amount: quote.baseRoomTotal,
      referenceCode: 'ROOM',
      createdBy: isPublic ? 'online' : req.sessionUser?.userName || 'staff',
      createdAt: nowIso(),
    },
  ];
  if (quote.weekendSurchargeAmount > 0) {
    folioItems.push({
      id: uid(),
      type: 7,
      description: `Phụ thu cuối tuần (+15% × ${quote.weekendNights} đêm T6/T7)`,
      amount: quote.weekendSurchargeAmount,
      referenceCode: 'WEEKEND15',
      createdBy: 'system',
      createdAt: nowIso(),
    });
  }
  if (quote.vipDiscountAmount > 0) {
    folioItems.push({
      id: uid(),
      type: 6,
      description: 'Ưu đãi thành viên VIP (10%)',
      amount: -quote.vipDiscountAmount,
      referenceCode: 'VIP10',
      createdBy: 'system',
      createdAt: nowIso(),
    });
  }
  if (quote.promoDiscountAmount > 0 && quote.promoCode) {
    const promo = promoCodes.find((p) => p.code === quote.promoCode);
    if (promo) promo.currentUses += 1;
    folioItems.push({
      id: uid(),
      type: 6,
      description: `Mã ưu đãi ${quote.promoCode}`,
      amount: -quote.promoDiscountAmount,
      referenceCode: quote.promoCode,
      createdBy: 'system',
      createdAt: nowIso(),
    });
  }

  const created = {
    id: uid(),
    bookingCode,
    roomId: info.room.id,
    guestId: guest.id,
    guestName: guest.fullName,
    guestPhone: guest.phone,
    guestEmail: body.guestEmail || guest.email || null,
    adults: Number(body.adults) || 1,
    children: Number(body.children) || 0,
    specialRequests: body.specialRequests || null,
    checkInDate: body.checkInDate,
    checkOutDate: body.checkOutDate,
    pricePerNight: info.room.basePricePerNight,
    status: isPublic ? 1 : 2, // Pending online, Confirmed walk-in
    createdAt: nowIso(),
    checkInDeadlineUtc: new Date(Date.now() + (isPublic ? 60 : 180) * 60_000).toISOString(),
    holdExtensionMinutes: 0,
    holdNote: null,
    settledAtUtc: null,
    folioItems,
    payments: [],
  };
  bookings.unshift(created);
  addAudit(
    req,
    isPublic ? 'BookingCreatedOnline' : 'BookingCreated',
    'Booking',
    created.id,
    `Đặt phòng ${bookingCode} — P.${info.room.roomNumber} (${guest.fullName})`
  );
  return { created, totalAmount: quote.finalTotal };
};

api.get('/bookings', requireStaff, (req, res) => {
  const status = req.query.status ? Number(req.query.status) : null;
  const q = String(req.query.q || '').trim().toLowerCase();
  let list = bookings.map(toBookingSummary);
  if (status !== null) list = list.filter((b) => b.status === status);
  if (q) {
    list = list.filter(
      (b) =>
        b.bookingCode.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestPhone.toLowerCase().includes(q) ||
        b.roomNumber.toLowerCase().includes(q)
    );
  }
  res.json(list);
});

api.get('/bookings/timeline', requireStaff, (req, res) => {
  const from = req.query.from ? String(req.query.from) : dayIso(-3);
  const to = req.query.to ? String(req.query.to) : dayIso(14);
  const list = bookings
    .filter((b) => b.status !== 5 && b.status !== 6 && datesOverlap(from, to, b.checkInDate, b.checkOutDate))
    .map((b) => {
      const totals = computeBookingTotals(b);
      return {
        bookingId: b.id,
        bookingCode: b.bookingCode,
        roomId: b.roomId,
        guestName: b.guestName,
        guestPhone: b.guestPhone,
        checkInDate: b.checkInDate,
        checkOutDate: b.checkOutDate,
        status: b.status,
        statusName: BOOKING_STATUS_NAME[b.status] ?? 'Pending',
        totalAmount: totals.totalAmount,
        paidAmount: totals.paidAmount,
        pendingDepositAmount: totals.pendingDepositAmount,
        balanceDue: totals.balanceDue,
      };
    });
  res.json(list);
});

api.post('/bookings', requireStaff, (req, res) => {
  const result = createBookingRecord(req, req.body, false);
  if (result.error) return res.status(result.error.status).json({ message: result.error.message });
  res.status(201).json({
    id: result.created.id,
    bookingCode: result.created.bookingCode,
    totalAmount: result.totalAmount,
  });
});

api.post('/bookings/public', (req, res) => {
  const result = createBookingRecord(req, req.body, true);
  if (result.error) return res.status(result.error.status).json({ message: result.error.message });
  res.status(201).json({
    id: result.created.id,
    bookingCode: result.created.bookingCode,
    totalAmount: result.totalAmount,
  });
});

api.get('/bookings/public/lookup', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const phone = normalizePhone(req.query.phone || '');
  const bk = bookings.find(
    (b) =>
      (b.bookingCode.toUpperCase() === code || b.id === code) &&
      normalizePhone(b.guestPhone) === phone
  );
  if (!bk) {
    return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng khớp với mã và số điện thoại.' });
  }
  res.json(toPublicLookup(bk));
});

api.post('/bookings/public/cancel', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const phone = normalizePhone(req.body?.phone || '');
  const bk = bookings.find(
    (b) =>
      (b.bookingCode.toUpperCase() === code || b.id === code) &&
      normalizePhone(b.guestPhone) === phone
  );
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  if (![1, 2].includes(bk.status)) {
    return res.status(400).json({ message: 'Chỉ có thể hủy đơn đang Chờ xác nhận hoặc Đã xác nhận.' });
  }
  bk.status = 5;
  addAudit(req, 'PublicBookingCancelled', 'Booking', bk.id, `Khách tự hủy đơn ${bk.bookingCode}`);
  res.json(toPublicLookup(bk));
});

api.post('/bookings/public/deposit', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const phone = normalizePhone(req.body?.phone || '');
  const amount = Number(req.body?.amount) || 0;
  const bk = bookings.find(
    (b) =>
      (b.bookingCode.toUpperCase() === code || b.id === code) &&
      normalizePhone(b.guestPhone) === phone
  );
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  if (amount <= 0) return res.status(400).json({ message: 'Số tiền đặt cọc không hợp lệ.' });
  bk.payments.push({
    id: uid(),
    amount,
    method: Number(req.body?.method) || 4,
    type: 1,
    status: 2, // PendingVerification
    transactionRef: req.body?.transactionRef || `ASA ${bk.bookingCode}`,
    note: 'Khách khai báo chuyển cọc qua Cổng khách hàng',
    recordedBy: 'guest-portal',
    paidAtUtc: nowIso(),
    verifiedBy: null,
    verifiedAtUtc: null,
  });
  addAudit(req, 'DepositSubmitted', 'Booking', bk.id, `Khách báo cọc ${amount.toLocaleString('vi-VN')}đ cho đơn ${bk.bookingCode}`);
  res.json(toPublicLookup(bk));
});

api.put('/bookings/:id/confirm', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  bk.status = 2;
  addAudit(req, 'BookingConfirmed', 'Booking', bk.id, `Xác nhận đơn ${bk.bookingCode}`);
  res.status(204).end();
});

api.put('/bookings/:id/check-in', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const room = rooms.find((r) => r.id === bk.roomId);
  if (!room) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
  if (room.roomStatus === 2 && !bookings.some((b) => b.id === bk.id && b.status === 3)) {
    return res.status(409).json({ message: `Phòng P.${room.roomNumber} hiện đang có khách.` });
  }
  const guest = guests.find((g) => g.id === bk.guestId);
  if (guest) {
    if (req.body?.identityType) guest.identityType = Number(req.body.identityType);
    if (req.body?.identityNumber) guest.identityNumber = String(req.body.identityNumber).toUpperCase();
    if (req.body?.nationality) guest.nationality = String(req.body.nationality);
  }
  bk.status = 3;
  room.roomStatus = 2;
  addAudit(req, 'BookingCheckedIn', 'Booking', bk.id, `Check-in đơn ${bk.bookingCode} vào P.${room.roomNumber}`);
  res.status(204).end();
});

api.put('/bookings/:id/check-out', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const room = rooms.find((r) => r.id === bk.roomId);
  const extra = Number(req.body?.additionalPosCharges) || 0;
  if (extra > 0) {
    bk.folioItems.push({
      id: uid(),
      type: 2,
      description: 'Phụ thu dịch vụ / Minibar khi Check-out',
      amount: extra,
      referenceCode: 'CHECKOUT-EXTRA',
      createdBy: req.sessionUser.userName,
      createdAt: nowIso(),
    });
  }
  const totals = computeBookingTotals(bk);
  if (totals.balanceDue > 0 && req.body?.paymentMethod) {
    bk.payments.push({
      id: uid(),
      amount: totals.balanceDue,
      method: Number(req.body.paymentMethod),
      type: 2,
      status: 1,
      transactionRef: req.body?.transactionRef || null,
      note: 'Thanh toán tất toán khi trả phòng',
      recordedBy: req.sessionUser.userName,
      paidAtUtc: nowIso(),
      verifiedBy: req.sessionUser.userName,
      verifiedAtUtc: nowIso(),
    });
  }
  bk.status = 4;
  bk.settledAtUtc = nowIso();
  if (room) room.roomStatus = 3; // Dirty
  addAudit(req, 'BookingCheckedOut', 'Booking', bk.id, `Check-out đơn ${bk.bookingCode}`);
  res.status(204).end();
});

api.put('/bookings/:id/cancel', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  bk.status = 5;
  addAudit(req, 'BookingCancelled', 'Booking', bk.id, `Hủy đơn ${bk.bookingCode}`);
  res.status(204).end();
});

api.put('/bookings/:id/extend-hold', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const mins = Number(req.body?.minutes) || 30;
  if (bk.holdExtensionMinutes + mins > 60) {
    return res.status(400).json({ message: 'Tổng thời gian gia hạn giữ phòng tối đa là 60 phút.' });
  }
  bk.holdExtensionMinutes += mins;
  bk.checkInDeadlineUtc = new Date(
    new Date(bk.checkInDeadlineUtc).getTime() + mins * 60_000
  ).toISOString();
  bk.holdNote = req.body?.note || bk.holdNote;
  addAudit(req, 'BookingHoldExtended', 'Booking', bk.id, `Gia hạn giữ phòng ${bk.bookingCode} thêm ${mins} phút`);
  res.status(204).end();
});

api.get('/bookings/:id/folio', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  res.json(toBookingFolio(bk));
});

api.post('/bookings/:id/folio-items', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const item = {
    id: uid(),
    type: Number(req.body?.type) || 8,
    description: String(req.body?.description || 'Khoản mục Folio'),
    amount: Number(req.body?.amount) || 0,
    referenceCode: req.body?.referenceCode || null,
    createdBy: req.sessionUser.userName,
    createdAt: nowIso(),
  };
  bk.folioItems.push(item);
  addAudit(req, 'FolioItemAdded', 'Booking', bk.id, `Thêm Folio "${item.description}" cho ${bk.bookingCode}`);
  res.status(201).json({ id: item.id });
});

api.post('/bookings/:id/payments', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const payment = {
    id: uid(),
    amount: Number(req.body?.amount) || 0,
    method: Number(req.body?.method) || 1,
    type: Number(req.body?.type) || 2,
    status: 1, // Verified immediately by staff
    transactionRef: req.body?.transactionRef || null,
    note: req.body?.note || null,
    recordedBy: req.sessionUser.userName,
    paidAtUtc: nowIso(),
    verifiedBy: req.sessionUser.userName,
    verifiedAtUtc: nowIso(),
  };
  bk.payments.push(payment);
  if (bk.status === 1 && payment.type === 1) bk.status = 2;
  addAudit(req, 'PaymentRecorded', 'Booking', bk.id, `Ghi nhận thanh toán ${payment.amount.toLocaleString('vi-VN')}đ cho ${bk.bookingCode}`);
  res.status(201).json({ id: payment.id });
});

api.put('/bookings/:id/payments/:paymentId/verify', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const p = bk.payments.find((x) => x.id === req.params.paymentId);
  if (!p) return res.status(404).json({ message: 'Không tìm thấy giao dịch.' });
  p.status = 1;
  p.verifiedBy = req.sessionUser.userName;
  p.verifiedAtUtc = nowIso();
  if (bk.status === 1) bk.status = 2;
  addAudit(req, 'PaymentVerified', 'Booking', bk.id, `Xác minh giao dịch ${p.amount.toLocaleString('vi-VN')}đ cho ${bk.bookingCode}`);
  res.status(204).end();
});

api.put('/bookings/:id/payments/:paymentId/reject', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const p = bk.payments.find((x) => x.id === req.params.paymentId);
  if (!p) return res.status(404).json({ message: 'Không tìm thấy giao dịch.' });
  p.status = 3;
  if (req.body?.reason) p.note = `${p.note ? `${p.note} — ` : ''}Từ chối: ${req.body.reason}`;
  addAudit(req, 'PaymentRejected', 'Booking', bk.id, `Từ chối giao dịch cọc của ${bk.bookingCode}`);
  res.status(204).end();
});

api.put('/bookings/:id/change-room', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const oldRoom = rooms.find((r) => r.id === bk.roomId);
  const newRoom = rooms.find((r) => r.id === req.body?.newRoomId && !r.isDeleted);
  if (!newRoom) return res.status(404).json({ message: 'Không tìm thấy phòng đích.' });
  if (bk.status === 3 && oldRoom) {
    oldRoom.roomStatus = 3; // Dirty
    newRoom.roomStatus = 2; // Occupied
  }
  const diff = (newRoom.basePricePerNight - bk.pricePerNight) * calcNights(bk.checkInDate, bk.checkOutDate);
  if (req.body?.applyPriceDifference && diff !== 0) {
    bk.folioItems.push({
      id: uid(),
      type: 8,
      description: `Chênh lệch đổi phòng P.${oldRoom?.roomNumber ?? ''} → P.${newRoom.roomNumber}`,
      amount: diff,
      referenceCode: 'CHANGE-ROOM',
      createdBy: req.sessionUser.userName,
      createdAt: nowIso(),
    });
    bk.pricePerNight = newRoom.basePricePerNight;
  }
  bk.roomId = newRoom.id;
  addAudit(req, 'RoomChanged', 'Booking', bk.id, `Chuyển đơn ${bk.bookingCode} sang P.${newRoom.roomNumber}`);
  res.status(204).end();
});

api.put('/bookings/:id/extend-stay', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const oldNights = calcNights(bk.checkInDate, bk.checkOutDate);
  const newNights = calcNights(bk.checkInDate, req.body?.newCheckOutDate);
  const added = newNights - oldNights;
  if (added <= 0) return res.status(400).json({ message: 'Ngày trả phòng mới phải sau ngày hiện tại.' });
  bk.checkOutDate = req.body.newCheckOutDate;
  bk.folioItems.push({
    id: uid(),
    type: 1,
    description: `Gia hạn lưu trú thêm ${added} đêm`,
    amount: added * bk.pricePerNight,
    referenceCode: 'EXTEND-STAY',
    createdBy: req.sessionUser.userName,
    createdAt: nowIso(),
  });
  addAudit(req, 'StayExtended', 'Booking', bk.id, `Gia hạn đơn ${bk.bookingCode} thêm ${added} đêm`);
  res.status(204).end();
});

api.put('/bookings/:id/early-check-out', requireStaff, (req, res) => {
  const bk = bookings.find((b) => b.id === req.params.id);
  if (!bk) return res.status(404).json({ message: 'Không tìm thấy đơn đặt phòng.' });
  const penalty = Number(req.body?.penaltyAmount) || 0;
  if (penalty > 0) {
    bk.folioItems.push({
      id: uid(),
      type: 8,
      description: 'Phí trả phòng sớm',
      amount: penalty,
      referenceCode: 'EARLY-OUT',
      createdBy: req.sessionUser.userName,
      createdAt: nowIso(),
    });
  }
  const totals = computeBookingTotals(bk);
  if (totals.balanceDue > 0 && req.body?.paymentMethod) {
    bk.payments.push({
      id: uid(),
      amount: totals.balanceDue,
      method: Number(req.body.paymentMethod),
      type: 2,
      status: 1,
      transactionRef: req.body?.transactionRef || null,
      note: 'Tất toán trả phòng sớm',
      recordedBy: req.sessionUser.userName,
      paidAtUtc: nowIso(),
      verifiedBy: req.sessionUser.userName,
      verifiedAtUtc: nowIso(),
    });
  }
  bk.checkOutDate = req.body?.actualCheckOutDate || nowIso();
  bk.status = 4;
  bk.settledAtUtc = nowIso();
  const room = rooms.find((r) => r.id === bk.roomId);
  if (room) room.roomStatus = 3;
  addAudit(req, 'EarlyCheckOut', 'Booking', bk.id, `Trả phòng sớm đơn ${bk.bookingCode}`);
  res.status(204).end();
});

// --- GUESTS CRM & PUBLIC GUEST PORTAL ---
api.post('/guests/public/register', (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const phone = normalizePhone(req.body?.phone || '');
  const password = String(req.body?.password || '');
  if (!fullName || !phone || password.length < 6) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên, SĐT và mật khẩu (>=6 ký tự).' });
  }
  let guest = guests.find((g) => normalizePhone(g.phone) === phone);
  if (guest && guest.password) {
    return res.status(409).json({ message: 'Số điện thoại này đã có tài khoản thành viên.' });
  }
  if (!guest) {
    guest = {
      id: uid(),
      fullName,
      phone,
      email: req.body?.email || null,
      identityType: null,
      identityNumber: null,
      nationality: 'VN',
      dateOfBirth: null,
      isVip: false,
      notes: '',
      password,
      createdAt: nowIso(),
    };
    guests.unshift(guest);
  } else {
    guest.fullName = fullName;
    guest.email = req.body?.email || guest.email;
    guest.password = password;
  }
  const accessToken = `asa-guest-${crypto.randomBytes(16).toString('hex')}`;
  activeSessions.set(accessToken, { type: 'guest', id: guest.id, fullName: guest.fullName, role: 'Guest' });
  res.status(201).json({
    guestId: guest.id,
    fullName: guest.fullName,
    phone: guest.phone,
    email: guest.email,
    isVip: guest.isVip,
    accessToken,
  });
});

api.post('/guests/public/login', (req, res) => {
  const phone = normalizePhone(req.body?.phone || '');
  const password = String(req.body?.password || '');
  const guest = guests.find((g) => normalizePhone(g.phone) === phone);
  if (!guest || !guest.password || guest.password !== password) {
    return res.status(401).json({ message: 'Số điện thoại hoặc mật khẩu không chính xác.' });
  }
  const accessToken = `asa-guest-${crypto.randomBytes(16).toString('hex')}`;
  activeSessions.set(accessToken, { type: 'guest', id: guest.id, fullName: guest.fullName, role: 'Guest' });
  res.json({
    guestId: guest.id,
    fullName: guest.fullName,
    phone: guest.phone,
    email: guest.email,
    isVip: guest.isVip,
    accessToken,
  });
});

api.get('/guests/public/me/bookings', (req, res) => {
  if (!req.sessionUser || req.sessionUser.type !== 'guest') {
    return res.status(401).json({ message: 'Phiên thành viên đã hết hạn.' });
  }
  const guest = guests.find((g) => g.id === req.sessionUser.id);
  if (!guest) return res.json([]);
  const norm = normalizePhone(guest.phone);
  const myList = bookings
    .filter((b) => b.guestId === guest.id || normalizePhone(b.guestPhone) === norm)
    .map(toPublicLookup);
  res.json(myList);
});

api.get('/guests', requireStaff, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const list = guests
    .filter(
      (g) =>
        !q ||
        g.fullName.toLowerCase().includes(q) ||
        g.phone.toLowerCase().includes(q) ||
        (g.email || '').toLowerCase().includes(q)
    )
    .map((g) => ({
      id: g.id,
      fullName: g.fullName,
      phone: g.phone,
      email: g.email,
      identityType: g.identityType,
      identityTypeName: g.identityType ? IDENTITY_TYPE_NAME[g.identityType] : null,
      identityNumber: g.identityNumber,
      nationality: g.nationality,
      dateOfBirth: g.dateOfBirth,
      isVip: g.isVip,
      notes: g.notes,
      createdAt: g.createdAt,
    }));
  res.json(list);
});

api.get('/guests/:id', requireStaff, (req, res) => {
  const g = guests.find((x) => x.id === req.params.id);
  if (!g) return res.status(404).json({ message: 'Không tìm thấy khách hàng.' });
  const history = bookings
    .filter((b) => b.guestId === g.id || normalizePhone(b.guestPhone) === normalizePhone(g.phone))
    .map((b) => {
      const s = toBookingSummary(b);
      return {
        bookingId: b.id,
        bookingCode: b.bookingCode,
        roomNumber: s.roomNumber,
        roomTypeName: s.roomTypeName,
        checkInDate: b.checkInDate,
        checkOutDate: b.checkOutDate,
        adults: b.adults,
        children: b.children,
        totalAmount: s.totalAmount,
        status: b.status,
        statusName: s.statusName,
        createdAt: b.createdAt,
      };
    });
  const totalSpent = history
    .filter((h) => h.status !== 5 && h.status !== 6)
    .reduce((sum, h) => sum + h.totalAmount, 0);
  res.json({
    id: g.id,
    fullName: g.fullName,
    phone: g.phone,
    email: g.email,
    identityType: g.identityType,
    identityTypeName: g.identityType ? IDENTITY_TYPE_NAME[g.identityType] : null,
    identityNumber: g.identityNumber,
    nationality: g.nationality,
    dateOfBirth: g.dateOfBirth,
    isVip: g.isVip,
    notes: g.notes,
    createdAt: g.createdAt,
    totalStaysCount: history.filter((h) => [3, 4].includes(h.status)).length,
    totalSpent,
    bookings: history,
  });
});

api.put('/guests/:id', requireStaff, (req, res) => {
  const g = guests.find((x) => x.id === req.params.id);
  if (!g) return res.status(404).json({ message: 'Không tìm thấy khách hàng.' });
  Object.assign(g, {
    fullName: req.body?.fullName ?? g.fullName,
    phone: req.body?.phone ? normalizePhone(req.body.phone) : g.phone,
    email: req.body?.email ?? g.email,
    identityType: req.body?.identityType ?? g.identityType,
    identityNumber: req.body?.identityNumber ?? g.identityNumber,
    nationality: req.body?.nationality ?? g.nationality,
    dateOfBirth: req.body?.dateOfBirth ?? g.dateOfBirth,
    isVip: typeof req.body?.isVip === 'boolean' ? req.body.isVip : g.isVip,
    notes: req.body?.notes ?? g.notes,
  });
  addAudit(req, 'GuestUpdated', 'Guest', g.id, `Cập nhật hồ sơ khách ${g.fullName}`);
  res.status(204).end();
});

// --- PROMOS & WEBHOOKS ---
api.get('/promos/public/quote', (req, res) => {
  const quote = calculateStayQuote({
    roomId: String(req.query.roomId || ''),
    checkIn: String(req.query.checkIn || dayIso(0)),
    checkOut: String(req.query.checkOut || dayIso(1)),
    isVip: String(req.query.isVip) === 'true',
    promoCode: String(req.query.promoCode || ''),
  });
  if (!quote) return res.status(404).json({ message: 'Không tìm thấy phòng để báo giá.' });
  res.json(quote);
});

api.get('/promos', requireStaff, (_req, res) => res.json(promoCodes));

api.post('/promos', requireStaff, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ message: 'Vui lòng nhập mã giảm giá.' });
  if (promoCodes.some((p) => p.code === code)) {
    return res.status(409).json({ message: `Mã ${code} đã tồn tại.` });
  }
  const created = {
    id: uid(),
    code,
    description: String(req.body?.description || ''),
    discountType: Number(req.body?.discountType) === 2 ? 2 : 1,
    discountValue: Number(req.body?.discountValue) || 10,
    maxDiscountAmount: req.body?.maxDiscountAmount ? Number(req.body.maxDiscountAmount) : null,
    minOrderAmount: Number(req.body?.minOrderAmount) || 0,
    validFromUtc: req.body?.validFromUtc || nowIso(),
    validToUtc: req.body?.validToUtc || dayIso(90),
    maxUses: Number(req.body?.maxUses) || 100,
    currentUses: 0,
    isActive: true,
    createdAt: nowIso(),
  };
  promoCodes.unshift(created);
  addAudit(req, 'PromoCreated', 'PromoCode', created.id, `Tạo mã ưu đãi ${code}`);
  res.status(201).json(created);
});

api.put('/promos/:id/toggle', requireStaff, (req, res) => {
  const p = promoCodes.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ message: 'Không tìm thấy mã giảm giá.' });
  p.isActive = Boolean(req.body?.isActive);
  addAudit(req, 'PromoToggled', 'PromoCode', p.id, `${p.isActive ? 'Kích hoạt' : 'Tắt'} mã ${p.code}`);
  res.status(204).end();
});

api.post('/webhooks/vietqr/simulate', requireStaff, (req, res) => {
  const code = String(req.body?.bookingCode || '').trim().toUpperCase();
  const amount = Number(req.body?.amount) || 0;
  const txId = String(req.body?.transactionId || `VQR-${Date.now()}`);
  const bk = bookings.find((b) => b.bookingCode.toUpperCase() === code);
  if (!bk) {
    return res.json({
      matched: false,
      alreadyProcessed: false,
      bookingCode: code,
      bookingId: null,
      paymentId: null,
      message: `Không tìm thấy đơn nào có mã ${code}.`,
    });
  }
  const pending = bk.payments.find((p) => p.status === 2);
  let paymentId;
  if (pending) {
    pending.status = 1;
    pending.verifiedBy = 'vietqr-webhook';
    pending.verifiedAtUtc = nowIso();
    paymentId = pending.id;
  } else {
    const p = {
      id: uid(),
      amount,
      method: 4,
      type: 1,
      status: 1,
      transactionRef: txId,
      note: 'Tự động xác nhận qua VietQR Webhook',
      recordedBy: 'vietqr-webhook',
      paidAtUtc: nowIso(),
      verifiedBy: 'vietqr-webhook',
      verifiedAtUtc: nowIso(),
    };
    bk.payments.push(p);
    paymentId = p.id;
  }
  if (bk.status === 1) bk.status = 2;
  addAudit(req, 'VietQrWebhookProcessed', 'Booking', bk.id, `VietQR khớp ${amount.toLocaleString('vi-VN')}đ cho ${bk.bookingCode}`);
  res.json({
    matched: true,
    alreadyProcessed: false,
    bookingCode: bk.bookingCode,
    bookingId: bk.id,
    paymentId,
    message: `Đã tự động xác minh ${amount.toLocaleString('vi-VN')}đ cho đơn ${bk.bookingCode}.`,
  });
});

// --- POS (FoodOrderService) ---
api.get('/pos/menu/public', (_req, res) => {
  res.json(menuItems.filter((m) => m.isAvailable));
});
api.get('/pos/menu', requireStaff, (_req, res) => {
  res.json(menuItems.filter((m) => m.isAvailable));
});
api.get('/pos/menu/all', requireStaff, (_req, res) => {
  res.json(menuItems);
});

api.post('/pos/menu', requireStaff, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const name = String(req.body?.name || '').trim();
  if (!code || !name) return res.status(400).json({ message: 'Vui lòng nhập mã và tên món.' });
  const item = {
    id: uid(),
    code,
    name,
    category: req.body?.category || 'Món chính',
    description: req.body?.description || null,
    price: Number(req.body?.price) || 0,
    isAvailable: true,
  };
  menuItems.push(item);
  res.status(201).json(item);
});

api.put('/pos/menu/:id', requireStaff, (req, res) => {
  const item = menuItems.find((m) => m.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Không tìm thấy món ăn.' });
  item.name = req.body?.name ?? item.name;
  item.price = Number(req.body?.price ?? item.price);
  item.category = req.body?.category ?? item.category;
  item.description = req.body?.description ?? item.description;
  res.json(item);
});

api.put('/pos/menu/:id/availability', requireStaff, (req, res) => {
  const item = menuItems.find((m) => m.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Không tìm thấy món ăn.' });
  item.isAvailable = Boolean(req.body?.isAvailable);
  res.status(204).end();
});

api.delete('/pos/menu/:id', requireStaff, (req, res) => {
  const idx = menuItems.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Không tìm thấy món ăn.' });
  menuItems.splice(idx, 1);
  res.status(204).end();
});

api.get('/pos/orders', requireStaff, (req, res) => {
  let list = [...posOrders];
  if (req.query.status) list = list.filter((o) => o.status === Number(req.query.status));
  if (req.query.paymentMethod) {
    list = list.filter((o) => o.paymentMethod === Number(req.query.paymentMethod));
  }
  if (req.query.search) {
    const q = String(req.query.search).toLowerCase();
    list = list.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        (o.roomNumber || '').toLowerCase().includes(q) ||
        (o.guestName || '').toLowerCase().includes(q)
    );
  }
  const limit = Number(req.query.limit) || 50;
  res.json(list.slice(0, limit));
});

api.get('/pos/summary', requireStaff, (_req, res) => {
  const valid = posOrders.filter((o) => o.status !== 5);
  const dishMap = new Map();
  for (const ord of valid) {
    for (const it of ord.items) {
      const cur = dishMap.get(it.menuItemId) || {
        menuItemId: it.menuItemId,
        menuItemName: it.menuItemName,
        totalQuantity: 0,
        totalRevenue: 0,
      };
      cur.totalQuantity += it.quantity;
      cur.totalRevenue += it.quantity * it.unitPrice;
      dishMap.set(it.menuItemId, cur);
    }
  }
  const today = ymd(nowIso());
  res.json({
    fromDateVn: today,
    toDateVn: today,
    totalRevenue: valid.reduce((s, o) => s + o.totalAmount, 0),
    cashRevenue: valid.filter((o) => o.paymentMethod === 1).reduce((s, o) => s + o.totalAmount, 0),
    chargeToRoomRevenue: valid.filter((o) => o.paymentMethod === 2).reduce((s, o) => s + o.totalAmount, 0),
    totalDiscount: valid.reduce((s, o) => s + o.discountAmount, 0),
    totalOrders: posOrders.length,
    pendingOrders: posOrders.filter((o) => o.status === 1).length,
    preparingOrders: posOrders.filter((o) => o.status === 2).length,
    servedOrders: posOrders.filter((o) => o.status === 3).length,
    completedOrders: posOrders.filter((o) => o.status === 4).length,
    cancelledOrders: posOrders.filter((o) => o.status === 5).length,
    failedSyncOrders: posOrders.filter((o) => o.syncStatus === 2).length,
    topDishes: Array.from(dishMap.values()).sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 5),
  });
});

api.post('/pos/orders', requireStaff, (req, res) => {
  const reqItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (reqItems.length === 0) return res.status(400).json({ message: 'Giỏ hàng POS trống.' });
  const orderId = uid();
  const orderCode = `POS-${ymd(nowIso()).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const orderItems = reqItems.map((ri) => {
    const m = menuItems.find((x) => x.id === ri.menuItemId);
    return {
      id: uid(),
      posOrderId: orderId,
      menuItemId: ri.menuItemId,
      menuItemName: m?.name ?? 'Món nhà hàng',
      unitPrice: m?.price ?? 0,
      quantity: Number(ri.quantity) || 1,
    };
  });
  const subTotal = orderItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const discountAmount = Math.min(subTotal, Number(req.body?.discountAmount) || 0);
  const totalAmount = Math.max(0, subTotal - discountAmount);
  const paymentMethod = Number(req.body?.paymentMethod) || 1;
  let syncStatus = 0;

  if (paymentMethod === 2 && req.body?.bookingId) {
    const bk = bookings.find((b) => b.id === req.body.bookingId && b.status === 3);
    if (bk) {
      bk.folioItems.push({
        id: uid(),
        type: 2,
        description: `${orderCode} — ${orderItems.map((i) => `${i.menuItemName} ×${i.quantity}`).join(', ')}`,
        amount: totalAmount,
        referenceCode: orderCode,
        createdBy: req.sessionUser.userName,
        createdAt: nowIso(),
      });
      syncStatus = 1;
    } else {
      syncStatus = 2;
    }
  }

  const order = {
    id: orderId,
    orderCode,
    bookingId: req.body?.bookingId || null,
    roomNumber: req.body?.roomNumber || null,
    tableNumber: req.body?.tableNumber || null,
    guestName: req.body?.guestName || null,
    note: req.body?.note || null,
    paymentMethod,
    status: 1,
    subTotal,
    discountAmount,
    totalAmount,
    syncStatus,
    cancelReason: null,
    createdBy: req.sessionUser.userName,
    createdAt: nowIso(),
    updatedAt: null,
    items: orderItems,
  };
  posOrders.unshift(order);
  res.status(201).json({
    id: order.id,
    orderCode: order.orderCode,
    subTotal,
    discountAmount,
    totalAmount,
    status: order.status,
    paymentMethod: paymentMethod === 2 ? 'ChargeToRoom' : 'Cash',
    syncStatus: syncStatus === 1 ? 'Published' : syncStatus === 2 ? 'PublishFailed' : 'NotRequired',
    warning: syncStatus === 2 ? 'Không tìm thấy phòng đang Checked-In để treo bill.' : null,
  });
});

api.put('/pos/orders/:id/status', requireStaff, (req, res) => {
  const ord = posOrders.find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ message: 'Không tìm thấy đơn POS.' });
  ord.status = Number(req.body?.status) || ord.status;
  ord.updatedAt = nowIso();
  res.json(ord);
});

api.put('/pos/orders/:id/cancel', requireStaff, (req, res) => {
  const ord = posOrders.find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ message: 'Không tìm thấy đơn POS.' });
  if (ord.paymentMethod === 2 && ord.syncStatus === 1) {
    return res.status(400).json({ message: 'Không thể hủy đơn treo bill phòng đã đồng bộ sang HotelService.' });
  }
  ord.status = 5;
  ord.cancelReason = req.body?.reason || null;
  ord.updatedAt = nowIso();
  res.json(ord);
});

api.post('/pos/orders/:id/retry-sync', requireStaff, (req, res) => {
  const ord = posOrders.find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ message: 'Không tìm thấy đơn POS.' });
  ord.syncStatus = 1;
  res.json({ orderCode: ord.orderCode, syncStatus: 'Published' });
});

api.post('/pos/orders/retry-failed', requireStaff, (_req, res) => {
  const failed = posOrders.filter((o) => o.syncStatus === 2);
  failed.forEach((o) => {
    o.syncStatus = 1;
  });
  res.json({ total: failed.length, succeeded: failed.length, failed: 0 });
});

// --- STAFF USERS ---
api.get('/users', requireStaff, (_req, res) => {
  res.json(
    staffUsers.map((u) => ({
      id: u.id,
      userName: u.userName,
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }))
  );
});

api.put('/users/:id/status', requireStaff, (req, res) => {
  const u = staffUsers.find((x) => x.id === req.params.id);
  if (!u) return res.status(404).json({ message: 'Không tìm thấy nhân viên.' });
  if (u.role === 'Admin' && req.sessionUser.role !== 'Admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới có quyền chỉnh sửa tài khoản Admin.' });
  }
  u.isActive = Boolean(req.body?.isActive);
  addAudit(req, 'UserStatusUpdated', 'AppUser', u.id, `${u.isActive ? 'Kích hoạt' : 'Khóa'} tài khoản @${u.userName}`);
  res.status(204).end();
});

api.put('/users/:id/reset-password', requireStaff, (req, res) => {
  const u = staffUsers.find((x) => x.id === req.params.id);
  if (!u) return res.status(404).json({ message: 'Không tìm thấy nhân viên.' });
  if (u.role === 'Admin' && req.sessionUser.role !== 'Admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới có quyền đặt lại mật khẩu Admin.' });
  }
  u.password = String(req.body?.newPassword || '123456');
  addAudit(req, 'UserPasswordReset', 'AppUser', u.id, `Đặt lại mật khẩu cho @${u.userName}`);
  res.status(204).end();
});

api.put('/users/:id/role', requireStaff, (req, res) => {
  const u = staffUsers.find((x) => x.id === req.params.id);
  if (!u) return res.status(404).json({ message: 'Không tìm thấy nhân viên.' });
  const newRole = String(req.body?.role || u.role);
  if ((u.role === 'Admin' || newRole === 'Admin') && req.sessionUser.role !== 'Admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới có quyền thay đổi vai trò Admin.' });
  }
  u.role = newRole;
  addAudit(req, 'UserRoleUpdated', 'AppUser', u.id, `Đổi vai trò @${u.userName} thành ${newRole}`);
  res.status(204).end();
});

// --- REPORTS & AUDIT LOGS ---
api.get('/reports/revenue', requireStaff, (req, res) => {
  const fromDate = String(req.query.from || ymd(dayIso(-30)));
  const toDate = String(req.query.to || ymd(dayIso(0)));
  const settled = bookings.filter((b) => b.status === 4);
  const invoices = settled.map((b) => {
    const s = toBookingSummary(b);
    const settledAt = b.settledAtUtc || b.checkOutDate;
    return {
      bookingId: b.id,
      bookingCode: b.bookingCode,
      roomNumber: s.roomNumber,
      roomTypeName: s.roomTypeName,
      guestName: b.guestName,
      guestPhone: b.guestPhone,
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      settledAtUtc: settledAt,
      settledDateVn: ymd(settledAt),
      roomRevenue: Math.max(0, s.totalAmount - s.posCharges),
      posRevenue: s.posCharges,
      totalAmount: s.totalAmount,
    };
  });

  const dailyMap = new Map();
  for (const inv of invoices) {
    const d = dailyMap.get(inv.settledDateVn) || {
      date: inv.settledDateVn,
      bookingCount: 0,
      roomRevenue: 0,
      posRevenue: 0,
      totalRevenue: 0,
    };
    d.bookingCount += 1;
    d.roomRevenue += inv.roomRevenue;
    d.posRevenue += inv.posRevenue;
    d.totalRevenue += inv.totalAmount;
    dailyMap.set(inv.settledDateVn, d);
  }

  const totalRoomRevenue = invoices.reduce((s, i) => s + i.roomRevenue, 0);
  const totalPosRevenue = invoices.reduce((s, i) => s + i.posRevenue, 0);
  const pendingRevenue = bookings
    .filter((b) => [1, 2, 3].includes(b.status))
    .reduce((s, b) => s + computeBookingTotals(b).totalAmount, 0);

  res.json({
    fromDate,
    toDate,
    totalBookings: bookings.length,
    checkedInCount: bookings.filter((b) => b.status === 3).length,
    checkedOutCount: settled.length,
    cancelledCount: bookings.filter((b) => b.status === 5).length,
    invoiceCount: invoices.length,
    totalRoomRevenue,
    totalPosRevenue,
    grandTotalRevenue: totalRoomRevenue + totalPosRevenue,
    pendingRevenue,
    dailyBreakdown: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    invoices,
  });
});

api.get('/audit-logs', requireStaff, (req, res) => {
  const action = String(req.query.action || '').trim().toLowerCase();
  const keyword = String(req.query.keyword || '').trim().toLowerCase();
  const limit = Number(req.query.limit) || 100;
  let list = [...auditLogs];
  if (action) list = list.filter((a) => a.action.toLowerCase().includes(action));
  if (keyword) {
    list = list.filter(
      (a) =>
        a.summary.toLowerCase().includes(keyword) ||
        a.actorName.toLowerCase().includes(keyword) ||
        a.entityId.toLowerCase().includes(keyword)
    );
  }
  res.json(list.slice(0, limit));
});

app.use('/api', api);

// ============================================================================
// Frontend Serving (Vite Dev Middleware in Dev, Static Dist in Prod)
// ============================================================================

const NOOP_VITE_CLIENT_MODULE = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`;

async function startServer() {
  if (!IS_PROD) {
    const clientRequire = createRequire(path.join(WEB_CLIENT_ROOT, 'package.json'));
    const viteEntry = clientRequire.resolve('vite');
    const { createServer: createViteServer } = await import(pathToFileURL(viteEntry).href);
    const vite = await createViteServer({
      root: WEB_CLIENT_ROOT,
      configFile: path.join(WEB_CLIENT_ROOT, 'vite.config.js'),
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Serve WebSocket-free Vite client so CSS injection works without WS connection errors
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(NOOP_VITE_CLIENT_MODULE);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(WEB_CLIENT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `[ASA Grand] Server running at http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('[ASA Grand] Failed to start server:', err);
  process.exit(1);
});
