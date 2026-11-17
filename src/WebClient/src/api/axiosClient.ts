import axios from 'axios';

// Lưu ý: Thay cổng 7129 bằng cổng thực tế khi chạy Hotel.API trên máy của em
export const axiosClient = axios.create({
    baseURL: 'https://localhost:7129/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Bộ đón chặn (Interceptor): Tự động bóc tách câu thông báo lỗi tiếng Việt từ AsaExceptionMiddleware (.NET 8)
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const serverMessage =
            error.response?.data?.message ||
            'Không thể kết nối đến máy chủ Hotel Service. Vui lòng kiểm tra lại Backend.';
        return Promise.reject(new Error(serverMessage));
    }
);