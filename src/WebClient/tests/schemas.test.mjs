import test from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema, registerStaffSchema } from '../src/features/auth/schemas/authSchemas.ts';
import {
  createRoomSchema,
  createRoomTypeSchema,
  checkInSchema,
  checkInIdentitySchema,
  checkOutSchema,
} from '../src/features/rooms/schemas/roomSchemas.ts';
import { guestBookingSchema } from '../src/features/guest/schemas/guestBookingSchema.ts';

test('loginSchema validates required credentials', async () => {
  const valid = await loginSchema.validate({ username: ' manager ', password: '123456' });
  assert.equal(valid.username, 'manager');

  await assert.rejects(() => loginSchema.validate({ username: '', password: '123' }));
});

test('registerStaffSchema validates roles, password length and confirmation match', async () => {
  const valid = await registerStaffSchema.validate({
    userName: 'cashier.01',
    fullName: 'Lê Thu Ngân',
    role: 'Cashier',
    password: 'secret12',
    confirmPassword: 'secret12',
  });
  assert.equal(valid.role, 'Cashier');

  await assert.rejects(() =>
    registerStaffSchema.validate({
      userName: 'ab',
      fullName: 'Lê Thu Ngân',
      role: 'Cashier',
      password: 'secret12',
      confirmPassword: 'secret12',
    })
  );

  await assert.rejects(() =>
    registerStaffSchema.validate({
      userName: 'validuser',
      fullName: 'Valid Name',
      role: 'SuperUser',
      password: 'secret12',
      confirmPassword: 'secret12',
    })
  );

  await assert.rejects(() =>
    registerStaffSchema.validate({
      userName: 'validuser',
      fullName: 'Valid Name',
      role: 'Receptionist',
      password: 'secret12',
      confirmPassword: 'mismatch',
    })
  );
});

test('createRoomSchema & createRoomTypeSchema enforce floor, UUID, code and price guards', async () => {
  const validRoom = await createRoomSchema.validate({
    roomNumber: '101',
    floor: 1,
    roomTypeId: '550e8400-e29b-41d4-a716-446655440000',
    basePricePerNight: 1200000,
  });
  assert.equal(validRoom.floor, 1);

  await assert.rejects(() =>
    createRoomSchema.validate({
      roomNumber: '101',
      floor: 0,
      roomTypeId: 'not-a-guid',
      basePricePerNight: -10,
    })
  );

  const validType = await createRoomTypeSchema.validate({
    code: 'DLX',
    name: 'Deluxe Forest',
    maxOccupancy: 2,
    defaultPricePerNight: 1500000,
  });
  assert.equal(validType.code, 'DLX');

  await assert.rejects(() =>
    createRoomTypeSchema.validate({
      code: 'A',
      name: 'X',
      maxOccupancy: 0,
      defaultPricePerNight: -1,
    })
  );
});

test('checkInSchema & checkOutSchema validate phone, stay dates and POS charges', async () => {
  const validCheckIn = await checkInSchema.validate({
    guestName: 'Phạm Minh Khang',
    guestPhone: '0912345678',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-03',
  });
  assert.equal(validCheckIn.checkInImmediately, true);

  await assert.rejects(() =>
    checkInSchema.validate({
      guestName: 'Phạm Minh Khang',
      guestPhone: '0912345678',
      checkInDate: '2026-12-05',
      checkOutDate: '2026-12-03',
    })
  );

  const validOut = await checkOutSchema.validate({ additionalPosCharges: 0 });
  assert.equal(validOut.additionalPosCharges, 0);
  await assert.rejects(() => checkOutSchema.validate({ additionalPosCharges: -5000 }));

  const validIdentity = await checkInIdentitySchema.validate({
    identityType: 1,
    identityNumber: ' 079204001234 ',
    nationality: ' VN ',
  });
  assert.equal(validIdentity.identityNumber, '079204001234');

  await assert.rejects(() =>
    checkInIdentitySchema.validate({
      identityType: 1,
      identityNumber: '12',
      nationality: 'VN',
    })
  );
});

test('guestBookingSchema validates customer booking payload accurately', async () => {
  const valid = await guestBookingSchema.validate({
    guestName: 'Trần Thảo Vy',
    guestPhone: '0987654321',
    guestEmail: 'vy@example.com',
    checkInDate: '2026-12-10',
    checkOutDate: '2026-12-12',
    guests: 2,
    children: 1,
    specialRequests: 'Phòng tầng cao',
  });
  assert.equal(valid.guests, 2);
  assert.equal(valid.children, 1);

  await assert.rejects(() =>
    guestBookingSchema.validate({
      guestName: 'Trần Thảo Vy',
      guestPhone: '0987654321',
      guestEmail: 'vy@example.com',
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-12',
      guests: 2,
      children: -1,
    })
  );

  await assert.rejects(() =>
    guestBookingSchema.validate({
      guestName: 'Trần Thảo Vy',
      guestPhone: '0987654321',
      guestEmail: 'invalid-email',
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-10',
      guests: 2,
    })
  );
});
