import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, '..');

const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
  setItem: (key, val) => {
    memoryStorage.set(key, String(val));
  },
  removeItem: (key) => {
    memoryStorage.delete(key);
  },
  clear: () => memoryStorage.clear(),
  key: () => null,
  length: 0,
};

let vite;
let authMod;
let guestSliceMod;
let guestTypesMod;
let guestQueriesMod;
let axiosClientMod;

before(async () => {
  vite = await createServer({
    root: clientRoot,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  authMod = await vite.ssrLoadModule('/src/store/authSlice.ts');
  guestSliceMod = await vite.ssrLoadModule('/src/store/guestSlice.ts');
  guestTypesMod = await vite.ssrLoadModule('/src/features/guest/types/guest.types.ts');
  guestQueriesMod = await vite.ssrLoadModule('/src/features/guest/api/guestQueries.ts');
  axiosClientMod = await vite.ssrLoadModule('/src/api/axiosClient.ts');
});

after(async () => {
  await vite?.close();
});

test('authSlice: isAdminOrManager, role badges, setCredentials & logout', () => {
  assert.equal(authMod.isAdminOrManager('Admin'), true);
  assert.equal(authMod.isAdminOrManager('manager'), true);
  assert.equal(authMod.isAdminOrManager('Receptionist'), false);
  assert.equal(authMod.isAdminOrManager('Cashier'), false);

  assert.equal(authMod.getRoleBadgeStyle('Cashier').label, 'Thu ngân (Cashier)');

  const reducer = authMod.default;
  let state = reducer(undefined, { type: '@@INIT' });
  assert.equal(state.isAuthenticated, false);

  state = reducer(
    state,
    authMod.setCredentials({
      userId: 'u1',
      username: 'manager',
      fullName: 'Quản Lý ASA',
      role: 'Manager',
      accessToken: 'jwt-token-123',
    })
  );
  assert.equal(state.isAuthenticated, true);
  assert.equal(state.user?.userName, 'manager');

  state = reducer(state, authMod.logout());
  assert.equal(state.isAuthenticated, false);
  assert.equal(state.user, null);
});

test('guestSlice: preview/booking modals and receipt persistence', () => {
  const reducer = guestSliceMod.default;
  const sampleRoom = guestTypesMod.FALLBACK_PUBLIC_ROOMS[0];

  let state = reducer(undefined, { type: '@@INIT' });
  state = reducer(state, guestSliceMod.openGuestRoomPreview(sampleRoom));
  assert.equal(state.previewRoom?.roomNumber, sampleRoom.roomNumber);

  state = reducer(state, guestSliceMod.openGuestBookingModal(sampleRoom));
  assert.equal(state.previewRoom, null);
  assert.equal(state.selectedBookingRoom?.roomId, sampleRoom.roomId);

  const receipt = {
    bookingId: 'BK-TEST-01',
    roomId: sampleRoom.roomId,
    roomNumber: sampleRoom.roomNumber,
    roomTypeName: sampleRoom.roomTypeName,
    roomTypeCode: sampleRoom.roomTypeCode,
    guestName: 'Nguyễn Minh Quân',
    guestPhone: '0912345678',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-03',
    nights: 2,
    totalAmount: 2400000,
    createdAt: '2026-11-27T00:00:00Z',
    syncedToServer: true,
  };

  state = reducer(state, guestSliceMod.addGuestBookingReceipt(receipt));
  assert.equal(state.myBookings.length, 1);

  state = reducer(state, guestSliceMod.removeGuestBookingReceipt('BK-TEST-01'));
  assert.equal(state.myBookings.length, 0);

  // Guest Account login/logout & VietQR payment update
  state = reducer(state, guestSliceMod.openGuestAuthModal());
  assert.equal(state.isGuestAuthModalOpen, true);

  state = reducer(
    state,
    guestSliceMod.setGuestAccount({
      guestId: 'guest-01',
      fullName: 'Lương Quang Dũng',
      phone: '0865274818',
      email: 'dung@example.com',
      isVip: true,
      accessToken: 'guest.jwt.token',
    })
  );
  assert.equal(state.isGuestAuthModalOpen, false);
  assert.equal(state.guestAccount?.phone, '0865274818');

  state = reducer(state, guestSliceMod.addGuestBookingReceipt(receipt));
  state = reducer(
    state,
    guestSliceMod.updateGuestBookingReceiptPayment({
      bookingId: 'BK-TEST-01',
      paidAmount: 750000,
      balanceDue: 1750000,
    })
  );
  assert.equal(state.myBookings[0].paidAmount, 750000);
  assert.equal(state.myBookings[0].balanceDue, 1750000);

  state = reducer(state, guestSliceMod.logoutGuestAccount());
  assert.equal(state.guestAccount, null);
});

test('getRoomVisualProfile maps VIP/Suite and Deluxe rooms to Forest Sanctuary assets', () => {
  const suiteProfile = guestTypesMod.getRoomVisualProfile('SUT', 'President VIP Suite');
  assert.equal(suiteProfile.image, '/images/room-sanctuary-suite.jpg');
  assert.equal(suiteProfile.areaSqm, 78);

  const deluxeProfile = guestTypesMod.getRoomVisualProfile('DLX', 'Deluxe Forest View');
  assert.equal(deluxeProfile.image, '/images/room-sanctuary-deluxe.jpg');
  assert.equal(deluxeProfile.areaSqm, 42);
});

test('5 floors x 10 room types = 50 rooms with 10 distinct photos and views', () => {
  const rooms = guestTypesMod.FALLBACK_PUBLIC_ROOMS;
  assert.equal(rooms.length, 50);

  const floors = new Set(rooms.map((r) => r.floor));
  assert.deepEqual([...floors].sort((a, b) => a - b), [1, 2, 3, 4, 5]);

  const typeMap = new Map();
  for (const r of rooms) {
    if (!typeMap.has(r.roomTypeCode)) {
      typeMap.set(r.roomTypeCode, r.roomTypeName);
    }
  }
  assert.equal(typeMap.size, 10);

  const uniqueImages = new Set();
  const uniqueViews = new Set();
  for (const [code, name] of typeMap.entries()) {
    const visual = guestTypesMod.getRoomVisualProfile(code, name, 1);
    uniqueImages.add(visual.image);
    uniqueViews.add(visual.viewLabel);
  }
  assert.equal(uniqueImages.size, 10);
  assert.equal(uniqueViews.size, 10);

  // All 50 rooms (5 floors x 10 room types) have 50 completely unique elevated VIP photos
  const allFiftyImages = new Set(
    rooms.map((r) =>
      guestTypesMod.getRoomVisualProfile(r.roomTypeCode, r.roomTypeName, {
        floor: r.floor,
        roomNumber: r.roomNumber,
      }).image
    )
  );
  assert.equal(allFiftyImages.size, 50);

  const f1Villa = guestTypesMod.getRoomVisualProfile('PRE', 'Presidential Forest Villa', 1);
  const f5Villa = guestTypesMod.getRoomVisualProfile('PRE', 'Presidential Forest Villa', 5);
  assert.ok(f5Villa.areaSqm > f1Villa.areaSqm);

  // Boutique curation keeps 4-5 architecturally matched rooms per floor (21 total)
  const curated = guestTypesMod.curateBoutiqueRooms(rooms);
  assert.equal(curated.length, 21);
  const floor1Codes = curated.filter((r) => r.floor === 1).map((r) => r.roomTypeCode);
  assert.deepEqual(floor1Codes, ['GDN', 'STR', 'ZEN', 'POL', 'FAM']);
  const curatedImages = new Set(
    curated.map((r) =>
      guestTypesMod.getRoomVisualProfile(r.roomTypeCode, r.roomTypeName, {
        floor: r.floor,
        roomNumber: r.roomNumber,
      }).image
    )
  );
  assert.equal(curatedImages.size, 21);
  for (let fl = 1; fl <= 5; fl += 1) {
    const count = curated.filter((r) => r.floor === fl).length;
    assert.ok(count >= 4 && count <= 5, `Floor ${fl} should have 4-5 rooms, got ${count}`);
  }
});

test('cancelPublicBooking trims payload, posts to /bookings/public/cancel, and returns Cancelled state', async () => {
  assert.equal(typeof guestQueriesMod.cancelPublicBooking, 'function');
  assert.equal(typeof guestQueriesMod.useCancelPublicBookingMutation, 'function');

  const originalPost = axiosClientMod.axiosClient.post;
  let capturedUrl = '';
  let capturedBody = null;

  axiosClientMod.axiosClient.post = async (url, body) => {
    capturedUrl = url;
    capturedBody = body;
    return {
      data: {
        id: '11111111-1111-1111-1111-111111111111',
        bookingCode: 'BK2026113001',
        roomNumber: '101',
        roomTypeName: 'Deluxe Forest View',
        guestName: 'Nguyễn Minh Quân',
        maskedPhone: '091***5678',
        checkInDate: '2026-12-01T00:00:00.000Z',
        checkOutDate: '2026-12-03T00:00:00.000Z',
        pricePerNight: 1200000,
        posCharges: 0,
        totalAmount: 2400000,
        status: 5,
        statusName: 'Cancelled',
        createdAt: '2026-11-30T08:00:00.000Z',
        checkInDeadlineUtc: '2026-12-01T11:00:00.000Z',
        holdExtensionMinutes: 0,
        holdNote: null,
      },
    };
  };

  try {
    const cancelled = await guestQueriesMod.cancelPublicBooking({
      code: '  BK2026113001  ',
      phone: '  0912345678 ',
    });

    assert.equal(capturedUrl, '/bookings/public/cancel');
    assert.deepEqual(capturedBody, {
      code: 'BK2026113001',
      phone: '0912345678',
    });
    assert.equal(cancelled.status, 5);
    assert.equal(cancelled.statusName, 'Cancelled');

    await assert.rejects(
      () => guestQueriesMod.cancelPublicBooking({ code: '  ', phone: '0912345678' }),
      /mã đặt phòng/i
    );
  } finally {
    axiosClientMod.axiosClient.post = originalPost;
  }
});

test('buildSavedReceiptLookupPrefill prepares lookup tab state from saved receipts', () => {
  assert.equal(typeof guestQueriesMod.buildSavedReceiptLookupPrefill, 'function');

  const syncedPrefill = guestQueriesMod.buildSavedReceiptLookupPrefill({
    bookingId: '  BK-SYNCED-01  ',
    guestPhone: ' 0912345678 ',
    syncedToServer: true,
  });
  assert.deepEqual(syncedPrefill, {
    activeTab: 'lookup',
    code: 'BK-SYNCED-01',
    phone: '0912345678',
    autoLookup: true,
  });

  const localPrefill = guestQueriesMod.buildSavedReceiptLookupPrefill({
    bookingId: 'LOCAL-ABC123',
    guestPhone: '0912345678',
    syncedToServer: false,
  });
  assert.deepEqual(localPrefill, {
    activeTab: 'lookup',
    code: 'LOCAL-ABC123',
    phone: '0912345678',
    autoLookup: false,
  });
});
