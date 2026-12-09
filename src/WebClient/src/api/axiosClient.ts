import axios, { AxiosRequestConfig } from 'axios';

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

interface RetryableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

interface StoredAuthPayload {
  userId: string;
  userName?: string;
  fullName: string;
  role: string;
  accessToken: string;
  refreshToken?: string;
}

// Gom nhiều request bị 401 đồng thời vào đúng 1 lần gọi POST /auth/refresh để tránh xoay vòng token 2 lần
let activeRefreshPromise: Promise<StoredAuthPayload | null> | null = null;

const tryRefreshSession = async (): Promise<StoredAuthPayload | null> => {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;

  let stored: StoredAuthPayload;
  try {
    stored = JSON.parse(raw) as StoredAuthPayload;
  } catch {
    return null;
  }

  if (!stored.refreshToken) return null;

  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post<StoredAuthPayload>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken: stored.refreshToken },
        {
          timeout: 15000,
          headers: { 'Content-Type': 'application/json' },
        }
      )
      .then((res) => {
        const refreshed = res.data;
        if (!refreshed?.accessToken) return null;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(refreshed));
        window.dispatchEvent(new CustomEvent('asa-token-refreshed', { detail: refreshed }));
        return refreshed;
      })
      .catch(() => null)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
};

// Request Interceptor: Tự động đính kèm JWT Token nhân viên (chỉ khi request chưa có Authorization riêng như Guest token)
axiosClient.interceptors.request.use(
  (config) => {
    const hasExplicitAuth = Boolean(
      config.headers?.Authorization ||
        (typeof (config.headers as { get?: (name: string) => unknown } | undefined)?.get === 'function' &&
          (config.headers as { get: (name: string) => unknown }).get('Authorization'))
    );
    if (hasExplicitAuth) {
      return config;
    }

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

// Response Interceptor: Tự động Refresh Token khi gặp 401, sau đó phân loại 403/400/Network
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const originalConfig = error.config as RetryableRequestConfig | undefined;
    const requestUrl = String(originalConfig?.url ?? '');

    const isLoginOrGuestEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/guests/public/');

    const isAuthEndpoint =
      isLoginOrGuestEndpoint ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/logout');

    if (status === 401 && originalConfig && !originalConfig._retry && !isAuthEndpoint) {
      originalConfig._retry = true;
      const refreshed = await tryRefreshSession();
      if (refreshed?.accessToken) {
        originalConfig.headers = {
          ...(originalConfig.headers ?? {}),
          Authorization: `Bearer ${refreshed.accessToken}`,
        };
        return axiosClient(originalConfig);
      }
    }

    if (status === 401) {
      // Không xóa phiên nhân viên và không ghi đè thông báo lỗi gốc khi đăng nhập sai hoặc gọi API Khách hàng
      if (isLoginOrGuestEndpoint) {
        return Promise.reject(
          new Error(data?.message || 'Thông tin đăng nhập không chính xác hoặc phiên đã hết hạn.')
        );
      }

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
