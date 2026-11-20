import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  GuestBookingReceipt,
  PublicRoomItem,
} from '../features/guest/types/guest.types';

const GUEST_BOOKINGS_KEY = 'asa_pms_guest_bookings';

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

interface GuestState {
  selectedBookingRoom: PublicRoomItem | null;
  previewRoom: PublicRoomItem | null;
  isMyBookingsOpen: boolean;
  myBookings: GuestBookingReceipt[];
}

const initialState: GuestState = {
  selectedBookingRoom: null,
  previewRoom: null,
  isMyBookingsOpen: false,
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
    addGuestBookingReceipt: (state, action: PayloadAction<GuestBookingReceipt>) => {
      state.myBookings.unshift(action.payload);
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
  addGuestBookingReceipt,
  removeGuestBookingReceipt,
} = guestSlice.actions;

export default guestSlice.reducer;
