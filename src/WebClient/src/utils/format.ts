export const formatVnd = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatVndCompact = (amount: number): string => {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
};

export const formatDateVi = (iso?: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

export const formatShortDateVi = (iso?: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
};

export const formatFullHeaderDate = (date: Date = new Date()): string => {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

export const calculateNights = (
  checkIn?: string | null,
  checkOut?: string | null
): number => {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diffMs = end.getTime() - start.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
};

export const toDateInputValue = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getInitials = (name?: string | null): string => {
  if (!name?.trim()) return 'NV';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export type HoldCountdownState = 'active' | 'warning' | 'expired' | 'unknown';

export interface HoldCountdownResult {
  state: HoldCountdownState;
  remainingMinutes: number;
  label: string;
}

/**
 * Computes a localized Vietnamese countdown summary until a booking's check-in hold deadline.
 */
export const formatHoldCountdown = (
  deadlineUtc?: string | null,
  now: Date = new Date()
): HoldCountdownResult => {
  if (!deadlineUtc) {
    return { state: 'unknown', remainingMinutes: 0, label: '—' };
  }

  const deadline = new Date(deadlineUtc);
  if (Number.isNaN(deadline.getTime()) || Number.isNaN(now.getTime())) {
    return { state: 'unknown', remainingMinutes: 0, label: '—' };
  }

  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0) {
    return {
      state: 'expired',
      remainingMinutes: 0,
      label: 'Đã quá hạn giữ phòng',
    };
  }

  const remainingMinutes = Math.max(1, Math.ceil(diffMs / 60000));
  const state: HoldCountdownState = remainingMinutes > 60 ? 'active' : 'warning';

  const totalHours = Math.floor(remainingMinutes / 60);
  const minutes = remainingMinutes % 60;

  let label: string;
  if (totalHours >= 24) {
    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    label = remHours > 0 ? `Còn ${days} ngày ${remHours} giờ` : `Còn ${days} ngày`;
  } else if (totalHours > 0 && minutes > 0) {
    label = `Còn ${totalHours} giờ ${minutes} phút`;
  } else if (totalHours > 0) {
    label = `Còn ${totalHours} giờ`;
  } else {
    label = `Còn ${minutes} phút`;
  }

  return { state, remainingMinutes, label };
};

/**
 * Returns true when a booking status allows guest self-service cancellation (Pending or Confirmed).
 */
export const canGuestSelfCancel = (status?: number | null): boolean => {
  return status === 1 || status === 2;
};
