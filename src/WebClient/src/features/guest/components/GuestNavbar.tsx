import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  logoutGuestAccount,
  openGuestAuthModal,
  openMyBookingsDrawer,
} from '../../../store/guestSlice';
import {
  BookmarkIcon,
  CloseIcon,
  HotelIcon,
  LogOutIcon,
  MenuIcon,
  ShieldIcon,
  StarIcon,
  UsersIcon,
} from '../../../components/Icons';

interface GuestNavbarProps {
  onOpenStaffPortal: () => void;
}

export const GuestNavbar: React.FC<GuestNavbarProps> = ({ onOpenStaffPortal }) => {
  const dispatch = useAppDispatch();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const myBookingsCount = useAppSelector((state) => state.guest.myBookings.length);
  const guestAccount = useAppSelector((state) => state.guest.guestAccount);
  const staffUser = useAppSelector((state) => state.auth.user);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { href: '#rooms', label: 'Phòng & Suite' },
    { href: '#dining', label: 'Ẩm thực' },
    { href: '#amenities', label: 'Tiện ích 5★' },
    { href: '#reviews', label: 'Đánh giá' },
    { href: '#contact', label: 'Liên hệ' },
  ];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'bg-ivory-50/95 backdrop-blur-md border-b border-champagne-400/25 shadow-soft text-obsidian-900'
          : 'bg-gradient-to-b from-forest-950/85 via-forest-950/40 to-transparent text-white'
      }`}
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-[76px] flex items-center justify-between gap-4">
        {/* Brand Monogram */}
        <a href="#top" className="flex items-center gap-3 group shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-forest-950 flex items-center justify-center shadow-gold-glow transition group-hover:scale-105">
            <HotelIcon size={20} strokeWidth={2} />
          </div>
          <div>
            <div className="font-display text-lg sm:text-xl tracking-wide leading-none font-bold">
              ASA GRAND
            </div>
            <div
              className={`text-[10px] uppercase tracking-[0.24em] font-semibold mt-1 ${
                scrolled ? 'text-champagne-600' : 'text-champagne-300'
              }`}
            >
              Forest Sanctuary
            </div>
          </div>
        </a>

        {/* Center Nav Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`relative py-1 text-sm font-semibold transition-colors after:content-[''] after:absolute after:left-1/2 after:-translate-x-1/2 after:bottom-0 after:h-[1.5px] after:w-0 hover:after:w-full after:bg-champagne-400 after:transition-all after:duration-300 ${
                scrolled
                  ? 'text-slate-600 hover:text-obsidian-900'
                  : 'text-white/85 hover:text-champagne-300'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Guest Account Login / Member Pill */}
          {guestAccount ? (
            <div className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-champagne-400/45 bg-champagne-500/15 px-2.5 py-1.5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => dispatch(openMyBookingsDrawer())}
                className="inline-flex items-center gap-1.5 text-xs font-bold hover:opacity-80 transition"
                title="Xem đơn đặt phòng & hạng thành viên của bạn"
              >
                {guestAccount.isVip && <StarIcon size={13} className="text-champagne-400" />}
                <span className="max-w-[110px] truncate">{guestAccount.fullName}</span>
              </button>
              <button
                type="button"
                onClick={() => dispatch(logoutGuestAccount())}
                title="Đăng xuất tài khoản khách hàng"
                className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:text-rose-400 transition"
              >
                <LogOutIcon size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => dispatch(openGuestAuthModal())}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                scrolled
                  ? 'border border-champagne-400/50 bg-champagne-100/60 text-obsidian-900 hover:bg-champagne-200/70'
                  : 'border border-champagne-300/35 bg-champagne-500/15 text-champagne-200 hover:bg-champagne-500/25 backdrop-blur-sm'
              }`}
            >
              <UsersIcon size={14} />
              <span>Đăng nhập</span>
            </button>
          )}

          {/* My Bookings Drawer Trigger */}
          <button
            type="button"
            onClick={() => dispatch(openMyBookingsDrawer())}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              scrolled
                ? 'border border-ivory-200 bg-ivory-50 text-obsidian-900 hover:bg-ivory-100'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm'
            }`}
          >
            <BookmarkIcon size={15} />
            <span className="hidden sm:inline">Đơn của tôi</span>
            {myBookingsCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-champagne-500 text-obsidian-950 text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {myBookingsCount}
              </span>
            )}
          </button>

          {/* Switch to Staff / Admin PMS */}
          <button
            type="button"
            onClick={onOpenStaffPortal}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              scrolled
                ? 'border border-obsidian-900/15 bg-white text-obsidian-900 hover:bg-obsidian-900 hover:text-white'
                : 'border border-white/25 bg-obsidian-950/45 text-white hover:bg-white hover:text-obsidian-950 backdrop-blur-sm'
            }`}
          >
            <ShieldIcon size={14} className="text-champagne-500" />
            {staffUser ? `Quản trị (${staffUser.role})` : 'Cổng nhân viên'}
          </button>

          {/* Primary Book Now CTA */}
          <a
            href="#rooms"
            className="hidden xl:inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-obsidian-950 text-xs font-bold shadow-gold-glow transition"
          >
            Đặt phòng ngay
          </a>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Menu"
            className={`lg:hidden p-2 rounded-xl transition ${
              scrolled
                ? 'border border-ivory-200 text-obsidian-900 hover:bg-ivory-100'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {mobileOpen ? <CloseIcon size={19} /> : <MenuIcon size={19} />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden bg-white text-obsidian-900 border-b border-ivory-200 shadow-elevated px-5 py-4 space-y-2 animate-fade-up">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-semibold text-obsidian-900 hover:bg-ivory-100 transition"
            >
              {link.label}
            </a>
          ))}
          <div className="pt-2 border-t border-ivory-200 flex flex-col gap-2">
            {guestAccount ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-champagne-100/50 text-xs font-bold text-obsidian-900">
                <span>Thành viên: {guestAccount.fullName}</span>
                <button
                  type="button"
                  onClick={() => {
                    dispatch(logoutGuestAccount());
                    setMobileOpen(false);
                  }}
                  className="text-rose-600 font-semibold"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  dispatch(openGuestAuthModal());
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-champagne-500 text-obsidian-950 text-sm font-bold flex items-center justify-center gap-2"
              >
                <UsersIcon size={15} />
                Đăng nhập / Đăng ký Khách hàng
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenStaffPortal();
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-ivory-300 text-sm font-semibold text-obsidian-900 flex items-center justify-center gap-2 hover:bg-ivory-100 transition"
            >
              <ShieldIcon size={15} className="text-champagne-600" />
              {staffUser ? `Vào Quản trị PMS (${staffUser.role})` : 'Đăng nhập Cổng nhân viên (PMS)'}
            </button>
            <a
              href="#rooms"
              onClick={() => setMobileOpen(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-obsidian-900 text-white text-sm font-semibold text-center"
            >
              Khám phá phòng trống
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
