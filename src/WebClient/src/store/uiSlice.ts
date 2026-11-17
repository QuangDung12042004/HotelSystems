import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UiState {
    isCreateRoomModalOpen: boolean;
    defaultRoomTypeId: string; // Lưu tạm RoomTypeId để test nhanh
}

const initialState: UiState = {
    isCreateRoomModalOpen: false,
    defaultRoomTypeId: '',
};

const uiSlice = createSlice({
    name: 'ui',
    initialState,
    reducers: {
        openCreateRoomModal: (state) => {
            state.isCreateRoomModalOpen = true;
        },
        closeCreateRoomModal: (state) => {
            state.isCreateRoomModalOpen = false;
        },
        setDefaultRoomTypeId: (state, action: PayloadAction<string>) => {
            state.defaultRoomTypeId = action.payload;
        },
    },
});

export const { openCreateRoomModal, closeCreateRoomModal, setDefaultRoomTypeId } = uiSlice.actions;
export default uiSlice.reducer;