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
});

test('getRoomVisualProfile maps VIP/Suite and Deluxe rooms to Forest Sanctuary assets', () => {
  const suiteProfile = guestTypesMod.getRoomVisualProfile('SUT', 'President VIP Suite');
  assert.equal(suiteProfile.image, '/images/forest-suite.jpg');
  assert.equal(suiteProfile.areaSqm, 78);

  const deluxeProfile = guestTypesMod.getRoomVisualProfile('DLX', 'Deluxe Forest View');
  assert.equal(deluxeProfile.image, '/images/forest-deluxe.jpg');
  assert.equal(deluxeProfile.areaSqm, 42);
});
