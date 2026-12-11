import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  logoutGuestAccount,
  openGuestAuthModal,
  openMyBookingsDrawer,
} from '../../../store/guestSlice';
import { RoyalSanctuaryCrest } from '../../../components/ForestAtmosphere';
import {
  BookmarkIcon,
  CloseIcon,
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
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 40;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const navLinks = [
    { href: '#rooms', roman: 'I', label: 'Dinh Thự & Phòng' },
    { href: '#dining', roman: 'II', label: 'Ẩm Thực' },
    { href: '#amenities', roman: 'III', label: 'Trải Nghiệm' },
    { href: '#reviews', roman: 'IV', label: 'Sổ Lưu Niệm' },
    { href: '#contact', roman: 'V', label: 'Liên Hệ' },
  ];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 pt-safe transform-gpu transition-colors duration-300 ${
        scrolled || mobileOpen
          ? 'bg-[#071510]/95 border-b border-champagne-400/25 text-ivory-50 shadow-[0_14px_40px_-10px_rgba(0,0,0,0.65)]'
          : 'bg-gradient-to-b from-[#06120D]/85 via-[#06120D]/40 to-transparent text-ivory-50'
      }`}
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-[64px] sm:h-[72px] lg:h-[80px] flex items-center justify-between gap-3 sm:gap-6">
        {/* Brand Crest & Wordmark */}
        <a
          href="#top"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-center gap-2.5 sm:gap-3 group shrink-0 whitespace-nowrap min-h-[44px]"
          aria-label="ASA Grand Forest Sanctuary"
        >
          <RoyalSanctuaryCrest
            size="sm"
            className="text-champagne-300 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="font-display text-base sm:text-lg lg:text-xl font-medium tracking-[0.18em] sm:tracking-[0.2em] text-ivory-50 leading-none">
            ASA GRAND
          </span>
        </a>

        {/* Center Stately Navigation Links (Desktop) */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-7 xl:gap-8"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative py-1.5 text-[13px] font-medium tracking-wide text-ivory-100/85 hover:text-champagne-300 whitespace-nowrap shrink-0 transition-colors after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:origin-left after:scale-x-0 hover:after:scale-x-100 after:bg-champagne-300 after:transition-transform after:duration-300"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right Utility & Reservation Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
          {guestAccount ? (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-sm border border-champagne-400/40 bg-[#0B2017] text-champagne-200 text-xs">
              <button
                type="button"
                onClick={() => dispatch(openMyBookingsDrawer())}
                className="inline-flex items-center gap-1.5 font-medium hover:text-ivory-50 transition whitespace-nowrap"
                title="Xem đơn đặt phòng & hạng thành viên của bạn"
              >
                {guestAccount.isVip && (
                  <StarIcon size={12} className="text-champagne-300 shrink-0" />
                )}
                <span className="max-w-[100px] lg:max-w-[110px] truncate">{guestAccount.fullName}</span>
              </button>
              <button
                type="button"
                onClick={() => dispatch(logoutGuestAccount())}
                title="Đăng xuất tài khoản khách hàng"
                aria-label="Đăng xuất tài khoản khách hàng"
                className="p-1 text-ivory-200/70 hover:text-rose-300 transition"
              >
                <LogOutIcon size={12} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => dispatch(openGuestAuthModal())}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[44px] text-xs font-medium tracking-wide text-ivory-100/85 hover:text-champagne-300 whitespace-nowrap shrink-0 transition-colors"
            >
              <UsersIcon size={13} className="text-champagne-300" />
              <span>Thành viên</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              dispatch(openMyBookingsDrawer());
            }}
            aria-label="Đơn đặt phòng của tôi"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[44px] min-w-[44px] sm:min-w-0 text-xs font-medium tracking-wide text-ivory-100/90 hover:text-champagne-300 whitespace-nowrap shrink-0 transition-colors"
          >
            <BookmarkIcon size={15} className="text-champagne-300" />
            <span className="hidden sm:inline">Đơn đặt</span>
            {myBookingsCount > 0 && (
              <span className="font-mono text-[11px] font-semibold text-champagne-300 tabular-nums">
                ({myBookingsCount})
              </span>
            )}
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:block w-px h-4 bg-champagne-400/30"
          />

          <button
            type="button"
            onClick={onOpenStaffPortal}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium tracking-wide text-ivory-200/75 hover:text-champagne-300 whitespace-nowrap shrink-0 transition-colors"
          >
            <ShieldIcon size={13} className="text-champagne-300" />
            <span>{staffUser ? `PMS (${staffUser.role})` : 'Quản trị'}</span>
          </button>

          {/* Visible on Tablet (md+) & Desktop */}
          <a
            href="#rooms"
            onClick={() => setMobileOpen(false)}
            className="hidden md:inline-flex items-center justify-center px-4 lg:px-5 py-2.5 min-h-[40px] rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 shadow-gold-glow transition-colors"
          >
            Đặt phòng
          </a>

          {/* Mobile & Tablet Menu Trigger (44x44px hitbox) */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng trình đơn' : 'Mở trình đơn'}
            aria-expanded={mobileOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm border border-champagne-400/40 bg-[#091A13]/90 text-champagne-200 hover:bg-forest-800 transition"
          >
            {mobileOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Concierge Drawer Overlay */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden fixed inset-0 top-[64px] sm:top-[72px] bg-[#06120D]/80 backdrop-blur-sm z-40"
          />
          <div className="lg:hidden fixed inset-x-0 top-[64px] sm:top-[72px] max-h-[calc(100dvh-64px)] sm:max-h-[calc(100dvh-72px)] overflow-y-auto z-50 bg-[#071510] text-ivory-100 border-b border-champagne-400/30 shadow-2xl px-5 sm:px-8 py-6 pb-safe space-y-5 animate-fade-up">
            <nav aria-label="Điều hướng di động" className="divide-y divide-champagne-400/15">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between py-3.5 min-h-[48px] text-[15px] font-medium text-ivory-100 hover:text-champagne-300 active:text-champagne-200 transition"
                >
                  <span className="flex items-center gap-3.5">
                    <span className="font-poetic italic text-base text-champagne-400 w-5">
                      {link.roman}
                    </span>
                    <span>{link.label}</span>
                  </span>
                  <span aria-hidden="true" className="text-champagne-400/50 text-xs">
                    ◆
                  </span>
                </a>
              ))}
            </nav>

            <div className="pt-4 border-t border-champagne-400/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {guestAccount ? (
                <div className="sm:col-span-2 flex items-center justify-between px-4 py-3 min-h-[48px] rounded-sm border border-champagne-400/35 bg-[#0B2017] text-xs font-semibold text-champagne-200">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      dispatch(openMyBookingsDrawer());
                    }}
                    className="inline-flex items-center gap-2 text-left"
                  >
                    {guestAccount.isVip && <StarIcon size={13} className="text-champagne-300" />}
                    <span>Thành viên: {guestAccount.fullName}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch(logoutGuestAccount());
                      setMobileOpen(false);
                    }}
                    className="px-2 py-1 text-rose-300 font-semibold"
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
                  className="w-full min-h-[48px] py-3 px-4 rounded-sm border border-champagne-400/40 bg-[#0B2017] text-champagne-200 text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 hover:border-champagne-300 transition"
                >
                  <UsersIcon size={14} className="text-champagne-300" />
                  Đăng nhập thành viên
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenStaffPortal();
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-sm border border-champagne-400/25 text-xs font-medium uppercase tracking-[0.12em] text-ivory-200/80 flex items-center justify-center gap-2 hover:bg-forest-800 transition"
              >
                <ShieldIcon size={14} className="text-champagne-300" />
                {staffUser ? `Quản trị PMS (${staffUser.role})` : 'Cổng nhân viên PMS'}
              </button>

              <a
                href="#rooms"
                onClick={() => setMobileOpen(false)}
                className="sm:col-span-2 w-full min-h-[48px] py-3.5 px-4 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center transition-colors shadow-gold-glow"
              >
                Khám phá 5 tầng dinh thự
              </a>
            </div>
          </div>
        </>
      )}
    </header>
  );
};
