import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { axiosClient } from '../api/axiosClient';
import { useAppDispatch, useAppSelector } from '../store';
import { getRoleBadgeStyle, isAdminOrManager, logout } from '../store/authSlice';
import {
  openCreateRoomModal,
  openCreateRoomTypeModal,
  openRegisterStaffModal,
  pushToast,
  setActiveSection,
  setMobileMenuOpen,
  toggleSidebar,
} from '../store/uiSlice';
import { ROOM_RACK_KEY, ROOM_TYPES_KEY } from '../features/rooms/api/roomQueries';
import { BOOKINGS_KEY, BOOKING_TIMELINE_KEY } from '../features/bookings/api/bookingQueries';
import { GUESTS_CRM_KEY } from '../features/guests/api/guestCrmQueries';
import {
  POS_ALL_MENU_KEY,
  POS_MENU_KEY,
  POS_ORDERS_KEY,
  POS_SUMMARY_KEY,
} from '../features/pos/api/posQueries';
import { STAFF_USERS_KEY } from '../features/staff/api/staffQueries';
import { REVENUE_REPORT_KEY } from '../features/reports/api/reportQueries';
import { AUDIT_LOGS_KEY } from '../features/audit/api/auditQueries';
import { PROMOS_KEY } from '../features/promos/api/promoQueries';
import { ChangePasswordModal } from '../features/auth/ChangePasswordModal';
import { formatFullHeaderDate, getInitials } from '../utils/format';
import {
  BedIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CoffeeIcon,
  GlobeIcon,
  HotelIcon,
  KeyIcon,
  LayersIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshIcon,
  ShieldIcon,
  StarIcon,
  UserPlusIcon,
  UsersIcon,
} from './Icons';

interface AppShellProps {
  children: React.ReactNode;
  occupancyRate: number;
  totalRooms: number;
  occupiedRooms: number;
  isFetching: boolean;
  onBackToGuestSite: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  occupancyRate,
  totalRooms,
  occupiedRooms,
  isFetching,
  onBackToGuestSite,
}) => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const user = useAppSelector((state) => state.auth.user);
  const { activeSection, sidebarCollapsed, mobileMenuOpen } = useAppSelector(
    (state) => state.ui
  );

  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const canManage = isAdminOrManager(user?.role);
  const roleBadge = getRoleBadgeStyle(user?.role);

  const handleLogout = () => {
    const refreshToken = user?.refreshToken;
    // Gửi yêu cầu thu hồi Refresh Token trên máy chủ (best-effort)
    void axiosClient.post('/auth/logout', { refreshToken: refreshToken ?? null }).catch(() => {
      // ignore network error on logout
    });
    dispatch(logout());
    queryClient.clear();
    dispatch(
      pushToast({
        variant: 'info',
        title: 'Đã đăng xuất khỏi hệ thống',
        description: 'Phiên đăng nhập đã được thu hồi an toàn. Hẹn gặp lại bạn!',
      })
    );
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ROOM_RACK_KEY });
    queryClient.invalidateQueries({ queryKey: ROOM_TYPES_KEY });
    queryClient.invalidateQueries({ queryKey: BOOKINGS_KEY });
    queryClient.invalidateQueries({ queryKey: BOOKING_TIMELINE_KEY });
    queryClient.invalidateQueries({ queryKey: GUESTS_CRM_KEY });
    queryClient.invalidateQueries({ queryKey: POS_MENU_KEY });
    queryClient.invalidateQueries({ queryKey: POS_ALL_MENU_KEY });
    queryClient.invalidateQueries({ queryKey: POS_ORDERS_KEY });
    queryClient.invalidateQueries({ queryKey: POS_SUMMARY_KEY });
    queryClient.invalidateQueries({ queryKey: STAFF_USERS_KEY });
    queryClient.invalidateQueries({ queryKey: REVENUE_REPORT_KEY });
    queryClient.invalidateQueries({ queryKey: AUDIT_LOGS_KEY });
    queryClient.invalidateQueries({ queryKey: PROMOS_KEY });
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-obsidian-950 text-white select-none">
      {/* Brand Header */}
      <div className="h-[72px] px-5 flex items-center justify-between border-b border-white/[0.07]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-obsidian-950 flex items-center justify-center shrink-0 shadow-gold-glow">
            <HotelIcon size={19} strokeWidth={2} />
          </div>
          {!sidebarCollapsed && (
            <div className="truncate">
              <div className="font-display text-lg tracking-wide text-white leading-none">
                ASA GRAND
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-champagne-400 font-semibold mt-1">
                Hotel PMS
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => dispatch(toggleSidebar())}
          aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
        >
          {sidebarCollapsed ? <ChevronRightIcon size={16} /> : <ChevronLeftIcon size={16} />}
        </button>

        <button
          type="button"
          onClick={() => dispatch(setMobileMenuOpen(false))}
          aria-label="Đóng menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
        >
          <CloseIcon size={18} />
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {!sidebarCollapsed && (
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Vận hành lễ tân
          </p>
        )}

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('rack'))}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'rack'
              ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <BedIcon
            size={18}
            className={activeSection === 'rack' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
          />
          {!sidebarCollapsed && <span className="truncate">Sơ đồ phòng (Rack)</span>}
        </button>

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('timeline'))}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'timeline'
              ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <CalendarIcon
            size={18}
            className={activeSection === 'timeline' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
          />
          {!sidebarCollapsed && <span className="truncate">Lịch phòng (Timeline)</span>}
        </button>

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('active-stays'))}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'active-stays'
              ? 'bg-gradient-to-r from-emerald-500/25 to-emerald-500/5 text-emerald-200 ring-1 ring-emerald-500/40'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <ReceiptIcon
              size={18}
              className={
                activeSection === 'active-stays' ? 'text-emerald-400 shrink-0' : 'shrink-0'
              }
            />
            {!sidebarCollapsed && <span className="truncate">Phòng đang hoạt động</span>}
          </span>
          {!sidebarCollapsed && occupiedRooms > 0 && (
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 font-mono text-[11px] font-bold tabular-nums">
              {occupiedRooms}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('bookings'))}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'bookings'
              ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <CalendarIcon
            size={18}
            className={activeSection === 'bookings' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
          />
          {!sidebarCollapsed && <span className="truncate">Đặt phòng</span>}
        </button>

        {(user?.role || '').toLowerCase() !== 'cashier' && (
          <button
            type="button"
            onClick={() => dispatch(setActiveSection('guests'))}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeSection === 'guests'
                ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <ShieldIcon
              size={18}
              className={activeSection === 'guests' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
            />
            {!sidebarCollapsed && <span className="truncate">Khách lưu trú (CRM)</span>}
          </button>
        )}

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('room-types'))}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'room-types'
              ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <LayersIcon
            size={18}
            className={
              activeSection === 'room-types' ? 'text-champagne-400 shrink-0' : 'shrink-0'
            }
          />
          {!sidebarCollapsed && <span className="truncate">Hạng phòng &amp; Giá</span>}
        </button>

        <button
          type="button"
          onClick={() => dispatch(setActiveSection('pos'))}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeSection === 'pos'
              ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <CoffeeIcon
            size={18}
            className={
              activeSection === 'pos' ? 'text-champagne-400 shrink-0' : 'shrink-0'
            }
          />
          {!sidebarCollapsed && <span className="truncate">Nhà hàng (POS)</span>}
        </button>

        {canManage && (
          <>
            {!sidebarCollapsed && (
              <p className="px-3 pt-5 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Quản trị &amp; Báo cáo
              </p>
            )}

            <button
              type="button"
              onClick={() => dispatch(setActiveSection('staff'))}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeSection === 'staff'
                  ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <UsersIcon
                size={18}
                className={activeSection === 'staff' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
              />
              {!sidebarCollapsed && <span className="truncate">Nhân sự</span>}
            </button>

            <button
              type="button"
              onClick={() => dispatch(setActiveSection('reports'))}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeSection === 'reports'
                  ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <ReceiptIcon
                size={18}
                className={activeSection === 'reports' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
              />
              {!sidebarCollapsed && <span className="truncate">Báo cáo doanh thu</span>}
            </button>

            <button
              type="button"
              onClick={() => dispatch(setActiveSection('promos'))}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeSection === 'promos'
                  ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <StarIcon
                size={18}
                className={activeSection === 'promos' ? 'text-champagne-400 shrink-0' : 'shrink-0'}
              />
              {!sidebarCollapsed && <span className="truncate">Khuyến mãi &amp; VietQR</span>}
            </button>

            <button
              type="button"
              onClick={() => dispatch(setActiveSection('audit-logs'))}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeSection === 'audit-logs'
                  ? 'bg-gradient-to-r from-champagne-500/20 to-champagne-500/5 text-champagne-200 ring-1 ring-champagne-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <ShieldIcon
                size={18}
                className={
                  activeSection === 'audit-logs' ? 'text-champagne-400 shrink-0' : 'shrink-0'
                }
              />
              {!sidebarCollapsed && <span className="truncate">Nhật ký kiểm toán</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                dispatch(setMobileMenuOpen(false));
                dispatch(openCreateRoomModal());
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] transition"
            >
              <PlusIcon size={18} className="text-champagne-400 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Thêm phòng mới</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                dispatch(setMobileMenuOpen(false));
                dispatch(openCreateRoomTypeModal());
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] transition"
            >
              <LayersIcon size={18} className="text-slate-400 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Thêm hạng phòng</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                dispatch(setMobileMenuOpen(false));
                dispatch(openRegisterStaffModal());
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] transition"
            >
              <UserPlusIcon size={18} className="text-slate-400 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Tạo tài khoản NV</span>}
            </button>
          </>
        )}
      </nav>

      {/* Live Occupancy Widget */}
      {!sidebarCollapsed && (
        <div className="mx-3 mb-3 p-4 rounded-xl bg-white/[0.04] border border-white/[0.07]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-400 font-medium">Công suất phòng</span>
            <span className="font-mono font-bold text-champagne-400 tabular-nums">
              {occupancyRate}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-champagne-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.min(100, occupancyRate)}%` }}
            />
          </div>
          <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-400 tabular-nums">
            <span>{occupiedRooms} đang có khách</span>
            <span>{totalRooms} tổng phòng</span>
          </div>
        </div>
      )}

      {/* Staff Profile & Logout */}
      <div className="p-3 border-t border-white/[0.07]">
        <div
          className={`flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] ${
            sidebarCollapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-champagne-400/25 to-champagne-600/25 border border-champagne-400/40 text-champagne-200 font-bold text-xs flex items-center justify-center shrink-0">
            {getInitials(user?.fullName)}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {user?.fullName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                @{user?.userName || 'staff'} · {user?.role}
              </div>
            </div>
          )}
          {!sidebarCollapsed && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsChangePasswordOpen(true)}
                title="Đổi mật khẩu"
                aria-label="Đổi mật khẩu"
                className="p-1.5 rounded-lg text-slate-400 hover:text-champagne-300 hover:bg-white/10 transition"
              >
                <KeyIcon size={15} />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
              >
                <LogOutIcon size={16} />
              </button>
            </div>
          )}
        </div>
        {sidebarCollapsed && (
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="w-full mt-2 p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition"
          >
            <LogOutIcon size={16} />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-ivory-100 text-obsidian-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-300 z-30 ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[264px]'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-obsidian-950/60 backdrop-blur-sm"
          onClick={() => dispatch(setMobileMenuOpen(false))}
        >
          <div
            className="w-[272px] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-20 h-[72px] bg-white/85 backdrop-blur-md border-b border-ivory-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => dispatch(setMobileMenuOpen(true))}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 rounded-xl border border-ivory-200 text-obsidian-900 hover:bg-ivory-100 transition"
            >
              <MenuIcon size={19} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="text-base sm:text-lg font-bold text-obsidian-900 tracking-tight truncate">
                  {activeSection === 'rack'
                    ? 'Sơ Đồ Phòng Lễ Tân'
                    : activeSection === 'timeline'
                    ? 'Lịch Phòng Trực Quan (Tape Chart)'
                    : activeSection === 'active-stays'
                    ? 'Phòng Đang Hoạt Động & Thanh Toán'
                    : activeSection === 'bookings'
                    ? 'Quản Lý Đơn Đặt Phòng'
                    : activeSection === 'guests'
                    ? 'Hồ Sơ Khách Lưu Trú (CRM)'
                    : activeSection === 'room-types'
                    ? 'Danh Mục Hạng Phòng & Biểu Giá'
                    : activeSection === 'pos'
                    ? 'Nhà Hàng & Dịch Vụ POS'
                    : activeSection === 'staff'
                    ? 'Quản Lý Nhân Sự'
                    : 'Báo Cáo Doanh Thu'}
                </h1>
                <span
                  className={`hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${roleBadge.className}`}
                >
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 capitalize truncate">
                {formatFullHeaderDate()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onBackToGuestSite}
              title="Chuyển sang Website Khách hàng"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-champagne-400/50 bg-champagne-100/60 hover:bg-champagne-200/70 text-obsidian-900 text-xs font-semibold transition"
            >
              <GlobeIcon size={15} className="text-champagne-600" />
              <span className="hidden xl:inline">Trang khách hàng</span>
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              title="Làm mới dữ liệu"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ivory-200 bg-white hover:bg-ivory-50 text-slate-600 hover:text-obsidian-900 text-xs font-semibold transition"
            >
              <RefreshIcon size={15} className={isFetching ? 'animate-spin text-champagne-600' : ''} />
              <span className="hidden sm:inline">Đồng bộ</span>
            </button>

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => dispatch(openCreateRoomTypeModal())}
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ivory-300 bg-white hover:bg-ivory-50 text-obsidian-900 text-xs font-semibold transition"
                >
                  <LayersIcon size={15} className="text-champagne-600" />
                  Hạng phòng
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(openCreateRoomModal())}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white text-xs sm:text-sm font-semibold shadow-soft transition"
                >
                  <PlusIcon size={16} className="text-champagne-400" />
                  <span>Tạo phòng</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
};
