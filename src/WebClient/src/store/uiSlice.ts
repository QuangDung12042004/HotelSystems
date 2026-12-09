import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RoomRackItem, RoomTypeOption } from '../features/rooms/types/room.types';

export type RoomViewMode = 'grid' | 'floor' | 'table';
export type AppSection =
  | 'rack'
  | 'timeline'
  | 'active-stays'
  | 'bookings'
  | 'guests'
  | 'room-types'
  | 'pos'
  | 'staff'
  | 'reports'
  | 'promos'
  | 'audit-logs';
export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface UiState {
  activeSection: AppSection;
  viewMode: RoomViewMode;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;

  isCreateRoomModalOpen: boolean;
  isCreateRoomTypeModalOpen: boolean;
  isRegisterStaffModalOpen: boolean;

  checkInRoom: RoomRackItem | null;
  checkInPresetDate: string | null;
  checkOutRoom: RoomRackItem | null;
  selectedRoomDetail: RoomRackItem | null;

  defaultRoomTypeId: string;
  customRoomTypes: RoomTypeOption[];
  toasts: ToastItem[];
}

const VIEW_MODE_KEY = 'asa_pms_view_mode';

const loadViewMode = (): RoomViewMode => {
  try {
    const saved = localStorage.getItem(VIEW_MODE_KEY);
    if (saved === 'grid' || saved === 'floor' || saved === 'table') return saved;
  } catch {
    // ignore storage errors
  }
  return 'grid';
};

const initialState: UiState = {
  activeSection: 'rack',
  viewMode: loadViewMode(),
  sidebarCollapsed: false,
  mobileMenuOpen: false,

  isCreateRoomModalOpen: false,
  isCreateRoomTypeModalOpen: false,
  isRegisterStaffModalOpen: false,

  checkInRoom: null,
  checkInPresetDate: null,
  checkOutRoom: null,
  selectedRoomDetail: null,

  defaultRoomTypeId: '',
  customRoomTypes: [],
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setActiveSection: (state, action: PayloadAction<AppSection>) => {
      state.activeSection = action.payload;
      state.mobileMenuOpen = false;
    },
    setViewMode: (state, action: PayloadAction<RoomViewMode>) => {
      state.viewMode = action.payload;
      try {
        localStorage.setItem(VIEW_MODE_KEY, action.payload);
      } catch {
        // ignore
      }
    },
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileMenuOpen: (state, action: PayloadAction<boolean>) => {
      state.mobileMenuOpen = action.payload;
    },

    openCreateRoomModal: (state, action: PayloadAction<string | undefined>) => {
      if (action.payload) {
        state.defaultRoomTypeId = action.payload;
      }
      state.isCreateRoomModalOpen = true;
    },
    closeCreateRoomModal: (state) => {
      state.isCreateRoomModalOpen = false;
    },

    openCreateRoomTypeModal: (state) => {
      state.isCreateRoomTypeModalOpen = true;
    },
    closeCreateRoomTypeModal: (state) => {
      state.isCreateRoomTypeModalOpen = false;
    },

    openRegisterStaffModal: (state) => {
      state.isRegisterStaffModalOpen = true;
    },
    closeRegisterStaffModal: (state) => {
      state.isRegisterStaffModalOpen = false;
    },

    openCheckInModal: (state, action: PayloadAction<RoomRackItem>) => {
      state.checkInRoom = action.payload;
      state.checkInPresetDate = null;
    },
    openCheckInModalWithDate: (
      state,
      action: PayloadAction<{ room: RoomRackItem; checkInDate: string }>
    ) => {
      state.checkInRoom = action.payload.room;
      state.checkInPresetDate = action.payload.checkInDate;
    },
    closeCheckInModal: (state) => {
      state.checkInRoom = null;
      state.checkInPresetDate = null;
    },

    openCheckOutModal: (state, action: PayloadAction<RoomRackItem>) => {
      state.checkOutRoom = action.payload;
    },
    closeCheckOutModal: (state) => {
      state.checkOutRoom = null;
    },

    openRoomDetail: (state, action: PayloadAction<RoomRackItem>) => {
      state.selectedRoomDetail = action.payload;
    },
    closeRoomDetail: (state) => {
      state.selectedRoomDetail = null;
    },

    setDefaultRoomTypeId: (state, action: PayloadAction<string>) => {
      state.defaultRoomTypeId = action.payload;
    },
    addCustomRoomType: (state, action: PayloadAction<RoomTypeOption>) => {
      const exists = state.customRoomTypes.some((t) => t.id === action.payload.id);
      if (!exists) {
        state.customRoomTypes.push(action.payload);
      }
      state.defaultRoomTypeId = action.payload.id;
    },

    pushToast: (state, action: PayloadAction<Omit<ToastItem, 'id'>>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      state.toasts.push({ id, ...action.payload });
      if (state.toasts.length > 4) {
        state.toasts.shift();
      }
    },
    dismissToast: (state, action: PayloadAction<string>) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setActiveSection,
  setViewMode,
  toggleSidebar,
  setMobileMenuOpen,
  openCreateRoomModal,
  closeCreateRoomModal,
  openCreateRoomTypeModal,
  closeCreateRoomTypeModal,
  openRegisterStaffModal,
  closeRegisterStaffModal,
  openCheckInModal,
  openCheckInModalWithDate,
  closeCheckInModal,
  openCheckOutModal,
  closeCheckOutModal,
  openRoomDetail,
  closeRoomDetail,
  setDefaultRoomTypeId,
  addCustomRoomType,
  pushToast,
  dismissToast,
} = uiSlice.actions;

export default uiSlice.reducer;
