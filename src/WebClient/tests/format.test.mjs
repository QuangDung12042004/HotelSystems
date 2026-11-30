import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatVnd,
  formatVndCompact,
  formatDateVi,
  formatShortDateVi,
  calculateNights,
  toDateInputValue,
  getInitials,
  formatHoldCountdown,
  canGuestSelfCancel,
} from '../src/utils/format.ts';

test('formatVnd & formatVndCompact format Vietnamese Dong cleanly', () => {
  const full = formatVnd(1200000);
  assert.match(full, /1\.200\.000/);
  assert.match(full, /₫/);

  const compact = formatVndCompact(2500000);
  assert.equal(compact, '2.500.000 ₫');
});

test('formatDateVi & formatShortDateVi handle valid ISO and empty inputs', () => {
  assert.equal(formatDateVi(null), '—');
  assert.equal(formatDateVi('not-a-date'), '—');
  assert.equal(formatDateVi('2026-11-27T00:00:00.000Z'), '27/11/2026');
  assert.match(formatShortDateVi('2026-11-27T00:00:00.000Z'), /^27[/-]11$/);
});

test('calculateNights calculates exact night count with minimum 1 night', () => {
  assert.equal(calculateNights('2026-12-01', '2026-12-04'), 3);
  assert.equal(calculateNights('2026-12-01', '2026-12-01'), 1);
  assert.equal(calculateNights('2026-12-05', '2026-12-01'), 1);
  assert.equal(calculateNights(null, null), 1);
});

test('toDateInputValue & getInitials format dates and Vietnamese names accurately', () => {
  assert.equal(toDateInputValue(new Date(2026, 10, 5)), '2026-11-05');
  assert.equal(getInitials('Nguyễn Minh Quân'), 'NQ');
  assert.equal(getInitials('Admin'), 'AD');
  assert.equal(getInitials(''), 'NV');
});

test('formatHoldCountdown classifies active, expiring soon, expired, and invalid deadlines', () => {
  const now = new Date('2026-11-30T10:00:00.000Z');

  // > 60 minutes remaining -> active
  const active = formatHoldCountdown('2026-11-30T12:30:00.000Z', now);
  assert.equal(active.state, 'active');
  assert.equal(active.remainingMinutes, 150);
  assert.match(active.label, /2 giờ 30 phút/);

  // <= 60 minutes remaining -> warning
  const soon = formatHoldCountdown('2026-11-30T10:45:00.000Z', now);
  assert.equal(soon.state, 'warning');
  assert.equal(soon.remainingMinutes, 45);
  assert.match(soon.label, /45 phút/);

  // <= 0 -> expired
  const expired = formatHoldCountdown('2026-11-30T09:55:00.000Z', now);
  assert.equal(expired.state, 'expired');
  assert.equal(expired.remainingMinutes, 0);
  assert.equal(expired.label, 'Đã quá hạn giữ phòng');

  // Invalid / null
  const invalid = formatHoldCountdown(null, now);
  assert.equal(invalid.state, 'unknown');
  assert.equal(invalid.label, '—');

  const malformed = formatHoldCountdown('not-a-timestamp', now);
  assert.equal(malformed.state, 'unknown');
  assert.equal(malformed.label, '—');

  // Exact 60-minute boundary -> warning
  const boundary = formatHoldCountdown('2026-11-30T11:00:00.000Z', now);
  assert.equal(boundary.state, 'warning');
  assert.equal(boundary.remainingMinutes, 60);
  assert.equal(boundary.label, 'Còn 1 giờ');

  // Multi-day hold -> active
  const multiDay = formatHoldCountdown('2026-12-02T13:00:00.000Z', now);
  assert.equal(multiDay.state, 'active');
  assert.equal(multiDay.label, 'Còn 2 ngày 3 giờ');
});

test('canGuestSelfCancel allows only Pending (1) and Confirmed (2) bookings', () => {
  assert.equal(canGuestSelfCancel(1), true);
  assert.equal(canGuestSelfCancel(2), true);
  assert.equal(canGuestSelfCancel(3), false);
  assert.equal(canGuestSelfCancel(4), false);
  assert.equal(canGuestSelfCancel(5), false);
  assert.equal(canGuestSelfCancel(0), false);
});
