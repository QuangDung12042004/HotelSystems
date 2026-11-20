import axios from 'axios';

export const AUTH_STORAGE_KEY = 'asa_pms_auth';

export const API_BASE_URL =
    (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env
        ?.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const axiosClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request Interceptor: Tự động đính kèm JWT Token vào mọi API
axiosClient.interceptors.request.use(
    (config) => {
        const raw = localStorage.getItem(AUTH_STORAGE_KEY);
        if (raw) {
            try {
                const { accessToken } = JSON.parse(raw);
                if (accessToken && config.headers) {
                    config.headers.Authorization = `Bearer ${accessToken}`;
                }
            } catch {
                localStorage.removeItem(AUTH_STORAGE_KEY);
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: Phân loại lỗi 401, 403, 400 (DomainException / Validation) và Network
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const data = error.response?.data;

        if (status === 401) {
            localStorage.removeItem(AUTH_STORAGE_KEY);
            window.dispatchEvent(new Event('asa-unauthorized'));
            return Promise.reject(
                new Error('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.')
            );
        }

        if (status === 403) {
            return Promise.reject(
                new Error('Bạn không đủ quyền hạn (Role) để thực hiện chức năng này.')
            );
        }

        // Trích xuất lỗi validation chi tiết của ASP.NET Core ModelState nếu có
        if (data?.errors && typeof data.errors === 'object') {
            const firstError = Object.values(data.errors).flat()[0];
            if (typeof firstError === 'string' && firstError.trim()) {
                return Promise.reject(new Error(firstError));
            }
        }

        const serverMessage =
            data?.message ||
            data?.title ||
            (error.code === 'ECONNABORTED'
                ? 'Yêu cầu tới Hotel Service bị quá thời gian phản hồi.'
                : 'Không thể kết nối đến máy chủ Hotel Service. Vui lòng kiểm tra lại Backend.');

        return Promise.reject(new Error(serverMessage));
    }
);
