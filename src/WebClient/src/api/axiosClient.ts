import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000, // Hủy request nếu quá 10 giây không phản hồi
});

// 1. Interceptor xử lý trước khi gửi Request (Tự động đính kèm JWT Token)
axiosClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('accessToken');
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error: AxiosError) => Promise.reject(error)
);

// 2. Interceptor xử lý sau khi nhận Response (Bóc tách sẵn .data và bắt lỗi chung)
axiosClient.interceptors.response.use(
    (response) => {
        // Trả về thẳng response.data để bên TanStack Query không cần gọi res.data nữa
        return response.data;
    },
    (error: AxiosError) => {
        if (error.response?.status === 401) {
            // Xử lý khi hết hạn đăng nhập (ví dụ: xóa token, đẩy về trang login)
            localStorage.removeItem('accessToken');
        }
        return Promise.reject(error);
    }
);

export default axiosClient;
