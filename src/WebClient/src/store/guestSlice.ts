import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  GuestAccountUser,
  GuestBookingReceipt,
  PublicRoomItem,
} from '../features/guest/types/guest.types';

const GUEST_BOOKINGS_KEY = 'asa_pms_guest_bookings';
const GUEST_AUTH_KEY = 'asa_pms_guest_auth';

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

interface GuestState {
  selectedBookingRoom: PublicRoomItem | null;
  previewRoom: PublicRoomItem | null;
  isMyBookingsOpen: boolean;
  isGuestAuthModalOpen: boolean;
  guestAccount: GuestAccountUser | null;
  myBookings: GuestBookingReceipt[];
}

const initialState: GuestState = {
  selectedBookingRoom: null,
  previewRoom: null,
  isMyBookingsOpen: false,
  isGuestAuthModalOpen: false,
  guestAccount: loadGuestAccount(),
  myBookings: loadBookings(),
};

const guestSlice = createSlice({
  name: 'guest',
  initialState,
  reducers: {
    openGuestBookingModal: (state, action: PayloadAction<PublicRoomItem>) => {
      state.previewRoom = null;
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
  setGuestAccount,
  logoutGuestAccount,
  addGuestBookingReceipt,
  updateGuestBookingReceiptPayment,
  removeGuestBookingReceipt,
} = guestSlice.actions;

export default guestSlice.reducer;
