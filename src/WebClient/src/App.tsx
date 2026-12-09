import React, { Suspense, lazy, useEffect } from 'react';
import { useQueryState, parseAsString } from 'nuqs';
import { useQueryClient } from '@tanstack/react-query';
import { useAppDispatch, useAppSelector } from './store';
import { logout, setCredentials, StaffUser } from './store/authSlice';
import { pushToast } from './store/uiSlice';
import { ToastContainer } from './components/ToastContainer';
import { SpinnerIcon } from './components/Icons';

const GuestPortal = lazy(() =>
  import('./features/guest/GuestPortal').then((m) => ({
    default: m.GuestPortal,
  }))
);
const AuthScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((m) => ({
    default: m.AuthScreen,
  }))
);
const AuthenticatedWorkspace = lazy(() =>
  import('./components/AuthenticatedWorkspace').then((m) => ({
    default: m.AuthenticatedWorkspace,
  }))
);

const PortalLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-forest-950 text-white flex flex-col items-center justify-center gap-3">
    <SpinnerIcon size={26} className="text-champagne-400" />
    <span className="text-xs uppercase tracking-[0.2em] text-champagne-300 font-semibold">
      ASA Grand Forest Sanctuary
    </span>
  </div>
);

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  // Chuyển đổi mượt giữa Website Khách hàng (mặc định) và Cổng quản trị nhân viên (?portal=staff) qua nuqs
  const [portal, setPortal] = useQueryState('portal', parseAsString);

  // Lắng nghe sự kiện hết hạn Token (401) & sự kiện Refresh Token tự động từ axiosClient
  useEffect(() => {
    const handleUnauthorized = () => {
      dispatch(logout());
      queryClient.clear();
      dispatch(
        pushToast({
          variant: 'warning',
          title: 'Phiên đăng nhập đã hết hạn',
          description: 'Vui lòng đăng nhập lại để tiếp tục làm việc.',
        })
      );
    };
    const handleTokenRefreshed = (evt: Event) => {
      const refreshedUser = (evt as CustomEvent<StaffUser>).detail;
      if (refreshedUser?.accessToken) {
        dispatch(setCredentials(refreshedUser));
      }
    };
    window.addEventListener('asa-unauthorized', handleUnauthorized);
    window.addEventListener('asa-token-refreshed', handleTokenRefreshed);
    return () => {
      window.removeEventListener('asa-unauthorized', handleUnauthorized);
      window.removeEventListener('asa-token-refreshed', handleTokenRefreshed);
    };
  }, [dispatch, queryClient]);

  const isStaffPortal = portal === 'staff';

  return (
    <>
      <Suspense fallback={<PortalLoadingFallback />}>
        {!isStaffPortal ? (
          <GuestPortal onOpenStaffPortal={() => setPortal('staff')} />
        ) : !isAuthenticated || !user ? (
          <AuthScreen onBackToGuest={() => setPortal(null)} />
        ) : (
          <AuthenticatedWorkspace onBackToGuest={() => setPortal(null)} />
        )}
      </Suspense>
      <ToastContainer />
    </>
  );
};

export default App;
