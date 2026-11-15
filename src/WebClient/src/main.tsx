import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/react';

import { store } from './store';
import './index.css';
import App from './App.tsx'; // Đổi thành './App.jsx' nếu bạn đang dùng file .jsx

// Khởi tạo instance của QueryClient với cấu hình mặc định tối ưu
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // Tránh gọi lại API liên tục mỗi khi chuyển tab trình duyệt
      retry: 1, // Thử gọi lại tối đa 1 lần nếu API bị lỗi
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <NuqsAdapter>
          <App />
        </NuqsAdapter>
      </QueryClientProvider>
    </Provider>
  </StrictMode>
);
