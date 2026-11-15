import { configureStore, createSlice } from '@reduxjs/toolkit';

// 1. Định nghĩa kiểu dữ liệu cho State của UI
interface UiState {
    isCreateRoomModalOpen: boolean;
}

const initialState: UiState = {
    isCreateRoomModalOpen: false,
};

// 2. Tạo uiSlice lưu trạng thái đóng/mở Modal tạo phòng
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
        toggleCreateRoomModal: (state) => {
            state.isCreateRoomModalOpen = !state.isCreateRoomModalOpen;
        },
    },
});

// Xuất các actions để dùng ở các component (ví dụ nút "Thêm phòng" hoặc nút "Hủy" trong Modal)
export const {
    openCreateRoomModal,
    closeCreateRoomModal,
    toggleCreateRoomModal,
} = uiSlice.actions;

// 3. Khởi tạo Redux Store bằng configureStore
export const store = configureStore({
    reducer: {
        ui: uiSlice.reducer,
    },
});

// 4. Xuất các kiểu dữ liệu chuẩn của Store cho TypeScript
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
