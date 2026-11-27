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
