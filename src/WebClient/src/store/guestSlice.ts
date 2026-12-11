import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  GuestAccountUser,
  GuestBookingReceipt,
  PublicRoomItem,
} from '../features/guest/types/guest.types';

const GUEST_BOOKINGS_KEY = 'asa_pms_guest_bookings';
const GUEST_AUTH_KEY = 'asa_pms_guest_auth';
const GUEST_FAVORITES_KEY = 'asa_pms_guest_favorites';

const loadBookings = (): GuestBookingReceipt[] => {
  try {
    const raw = localStorage.getItem(GUEST_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveBookings = (items: GuestBookingReceipt[]) => {
  try {
    localStorage.setItem(GUEST_BOOKINGS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
};

const loadFavoriteRoomIds = (): string[] => {
  try {
    const raw = localStorage.getItem(GUEST_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

const saveFavoriteRoomIds = (ids: string[]) => {
  try {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
};

const loadGuestAccount = (): GuestAccountUser | null => {
  try {
    const raw = localStorage.getItem(GUEST_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestAccountUser;
    return parsed?.accessToken ? parsed : null;
  } catch {
    return null;
  }
};

const saveGuestAccount = (account: GuestAccountUser | null) => {
  try {
    if (account) {
      localStorage.setItem(GUEST_AUTH_KEY, JSON.stringify(account));
    } else {
      localStorage.removeItem(GUEST_AUTH_KEY);
    }
  } catch {
    // ignore storage errors
  }
};

export type ConciergeServiceTab = 'dining' | 'spa';

interface GuestState {
  selectedBookingRoom: PublicRoomItem | null;
  previewRoom: PublicRoomItem | null;
  isMyBookingsOpen: boolean;
  isGuestAuthModalOpen: boolean;
  isCompareModalOpen: boolean;
  conciergeModalTab: ConciergeServiceTab | null;
  favoriteRoomIds: string[];
  compareRoomIds: string[];
  guestAccount: GuestAccountUser | null;
  myBookings: GuestBookingReceipt[];
}

const initialState: GuestState = {
  selectedBookingRoom: null,
  previewRoom: null,
  isMyBookingsOpen: false,
  isGuestAuthModalOpen: false,
  isCompareModalOpen: false,
  conciergeModalTab: null,
  favoriteRoomIds: loadFavoriteRoomIds(),
  compareRoomIds: [],
  guestAccount: loadGuestAccount(),
  myBookings: loadBookings(),
};

const guestSlice = createSlice({
  name: 'guest',
  initialState,
  reducers: {
    openGuestBookingModal: (state, action: PayloadAction<PublicRoomItem>) => {
      state.previewRoom = null;
      state.isCompareModalOpen = false;
      state.selectedBookingRoom = action.payload;
    },
    closeGuestBookingModal: (state) => {
      state.selectedBookingRoom = null;
    },
    openGuestRoomPreview: (state, action: PayloadAction<PublicRoomItem>) => {
      state.previewRoom = action.payload;
    },
    closeGuestRoomPreview: (state) => {
      state.previewRoom = null;
    },
    openMyBookingsDrawer: (state) => {
      state.isMyBookingsOpen = true;
    },
    closeMyBookingsDrawer: (state) => {
      state.isMyBookingsOpen = false;
    },
    openGuestAuthModal: (state) => {
      state.isGuestAuthModalOpen = true;
    },
    closeGuestAuthModal: (state) => {
      state.isGuestAuthModalOpen = false;
    },
    openCompareModal: (state) => {
      state.isCompareModalOpen = true;
    },
    closeCompareModal: (state) => {
      state.isCompareModalOpen = false;
    },
    openConciergeModal: (state, action: PayloadAction<ConciergeServiceTab>) => {
      state.conciergeModalTab = action.payload;
    },
    closeConciergeModal: (state) => {
      state.conciergeModalTab = null;
    },
    toggleFavoriteRoom: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      if (state.favoriteRoomIds.includes(id)) {
        state.favoriteRoomIds = state.favoriteRoomIds.filter((x) => x !== id);
      } else {
        state.favoriteRoomIds.unshift(id);
      }
      saveFavoriteRoomIds(state.favoriteRoomIds);
    },
    toggleCompareRoom: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      if (state.compareRoomIds.includes(id)) {
        state.compareRoomIds = state.compareRoomIds.filter((x) => x !== id);
      } else if (state.compareRoomIds.length < 3) {
        state.compareRoomIds.push(id);
      } else {
        state.compareRoomIds = [...state.compareRoomIds.slice(1), id];
      }
    },
    clearCompareRooms: (state) => {
      state.compareRoomIds = [];
      state.isCompareModalOpen = false;
    },
    setGuestAccount: (state, action: PayloadAction<GuestAccountUser>) => {
      state.guestAccount = action.payload;
      state.isGuestAuthModalOpen = false;
      saveGuestAccount(action.payload);
    },
    logoutGuestAccount: (state) => {
      state.guestAccount = null;
      saveGuestAccount(null);
    },
    addGuestBookingReceipt: (state, action: PayloadAction<GuestBookingReceipt>) => {
      state.myBookings.unshift(action.payload);
      saveBookings(state.myBookings);
    },
    updateGuestBookingReceiptPayment: (
      state,
      action: PayloadAction<{
        bookingId: string;
        paidAmount: number;
        pendingDepositAmount?: number;
        balanceDue: number;
      }>
    ) => {
      state.myBookings = state.myBookings.map((b) =>
        b.bookingId === action.payload.bookingId
          ? {
              ...b,
              paidAmount: action.payload.paidAmount,
              pendingDepositAmount: action.payload.pendingDepositAmount ?? b.pendingDepositAmount ?? 0,
              balanceDue: action.payload.balanceDue,
            }
          : b
      );
      saveBookings(state.myBookings);
    },
    removeGuestBookingReceipt: (state, action: PayloadAction<string>) => {
      state.myBookings = state.myBookings.filter((b) => b.bookingId !== action.payload);
      saveBookings(state.myBookings);
    },
  },
});

export const {
  openGuestBookingModal,
  closeGuestBookingModal,
  openGuestRoomPreview,
  closeGuestRoomPreview,
  openMyBookingsDrawer,
  closeMyBookingsDrawer,
  openGuestAuthModal,
  closeGuestAuthModal,
  openCompareModal,
  closeCompareModal,
  openConciergeModal,
  closeConciergeModal,
  toggleFavoriteRoom,
  toggleCompareRoom,
  clearCompareRooms,
  setGuestAccount,
  logoutGuestAccount,
  addGuestBookingReceipt,
  updateGuestBookingReceiptPayment,
  removeGuestBookingReceipt,
} = guestSlice.actions;

export default guestSlice.reducer;
