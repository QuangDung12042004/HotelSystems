import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AUTH_STORAGE_KEY } from '../api/axiosClient';

export type StaffRole = 'Admin' | 'Manager' | 'Receptionist' | 'Cashier' | string;

export interface StaffUser {
  userId: string;
  userName: string;
  fullName: string;
  role: StaffRole;
  accessToken: string;
  refreshToken?: string;
}

interface RawStaffUserResponse {
  userId: string;
  userName?: string;
  username?: string;
  fullName: string;
  role: StaffRole;
  accessToken: string;
  refreshToken?: string;
}

interface AuthState {
  user: StaffUser | null;
  isAuthenticated: boolean;
}

const normalizeUser = (raw: RawStaffUserResponse): StaffUser => ({
  userId: raw.userId,
  userName: raw.userName ?? raw.username ?? '',
  fullName: raw.fullName,
  role: raw.role,
  accessToken: raw.accessToken,
  refreshToken: raw.refreshToken,
});

const loadInitialAuth = (): AuthState => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { user: null, isAuthenticated: false };
    const parsed: RawStaffUserResponse = JSON.parse(raw);
    const normalized = normalizeUser(parsed);
    return {
      user: normalized,
      isAuthenticated: Boolean(normalized.accessToken),
    };
  } catch {
    return { user: null, isAuthenticated: false };
  }
};

export const isAdminOrManager = (role?: string): boolean => {
  if (!role) return false;
  const r = role.toLowerCase();
  return r === 'admin' || r === 'manager';
};

export const getRoleBadgeStyle = (role?: string): { label: string; className: string } => {
  switch ((role || '').toLowerCase()) {
    case 'admin':
      return {
        label: 'Quản trị (Admin)',
        className: 'bg-champagne-100 text-champagne-600 ring-1 ring-champagne-400/40',
      };
    case 'manager':
      return {
        label: 'Quản lý (Manager)',
        className: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
      };
    case 'receptionist':
      return {
        label: 'Lễ tân (Receptionist)',
        className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
      };
    case 'cashier':
      return {
        label: 'Thu ngân (Cashier)',
        className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
      };
    default:
      return {
        label: role || 'Nhân viên',
        className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
      };
  }
};

const authSlice = createSlice({
  name: 'auth',
  initialState: loadInitialAuth(),
  reducers: {
    setCredentials: (state, action: PayloadAction<RawStaffUserResponse>) => {
      const normalized = normalizeUser(action.payload);
      state.user = normalized;
      state.isAuthenticated = true;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(normalized));
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      localStorage.removeItem(AUTH_STORAGE_KEY);
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
