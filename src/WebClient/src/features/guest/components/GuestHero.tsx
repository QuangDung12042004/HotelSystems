import React, { useEffect, useRef, useState } from 'react';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { toDateInputValue } from '../../../utils/format';
import {
  RoyalOrnamentRule,
  RoyalSanctuaryCrest,
} from '../../../components/ForestAtmosphere';
import {
  CalendarIcon,
  SearchIcon,
  UsersIcon,
} from '../../../components/Icons';

interface GuestHeroProps {
  availableCount: number;
  isLive: boolean;
  roomTypeCodes: Array<{ code: string; name: string }>;
}

export const GuestHero: React.FC<GuestHeroProps> = ({
  availableCount,
  isLive,
  roomTypeCodes,
}) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const [checkIn, setCheckIn] = useQueryState(
    'checkIn',
    parseAsString.withDefault(toDateInputValue(today))
  );
  const [checkOut, setCheckOut] = useQueryState(
    'checkOut',
    parseAsString.withDefault(toDateInputValue(tomorrow))
  );
  const [guests, setGuests] = useQueryState('guests', parseAsInteger.withDefault(2));
  const [roomType, setRoomType] = useQueryState('type', parseAsString.withDefault(''));

  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setIsHeroVisible((prev) => (prev === visible ? prev : visible));
      },
      { threshold: 0, rootMargin: '120px 0px 120px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = document.getElementById('rooms');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section
        id="top"
        ref={heroRef}
        className={`relative min-h-[100svh] flex flex-col justify-between pt-20 pb-8 sm:pt-24 sm:pb-12 lg:pt-28 lg:pb-16 bg-[#06120D] overflow-hidden contain-paint-layout ${
          isHeroVisible ? '' : 'hero-paused'
        }`}
      >
        {/* Full-bleed Primeval Forest Palace Time-Lapse (Day → Dusk → Night → Dawn) */}
        <div className="absolute inset-0 overflow-hidden bg-[#06120D]">
          <div className="relative w-full h-full animate-ken-burns">
            {/* Base Frame: Morning Daylight */}
            <img
              src="/images/forest-hero.jpg"
              alt="ASA Grand Forest Sanctuary giữa thung lũng rừng nguyên sinh Sơn Trà ban ngày"
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            {/* Twilight / Golden Dusk Frame */}
            <img
              src="/images/forest-hero-dusk.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none hero-timelapse-dusk"
            />
            {/* Starry Midnight Frame */}
            <img
              src="/images/forest-hero-night.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none hero-timelapse-night"
            />
          </div>
          <div className="absolute inset-x-0 top-0 h-40 sm:h-44 bg-gradient-to-b from-[#06120D]/85 via-[#06120D]/40 to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06120D] via-[#06120D]/40 to-transparent pointer-events-none" />
        </div>

        {/* Subtle Architectural Champagne Hairline Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 sm:inset-5 lg:inset-7 border border-champagne-300/25 z-10"
        />

        {/* Monumental Centered Sanctuary Title */}
        <div className="relative z-20 max-w-4xl mx-auto px-5 sm:px-10 text-center my-auto pt-4 sm:pt-8 lg:pt-10 pb-6 animate-fade-up">
          <div className="flex justify-center mb-4 sm:mb-5">
            <RoyalSanctuaryCrest
              size="md"
              className="sm:hidden text-champagne-300 drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)]"
            />
            <RoyalSanctuaryCrest
              size="lg"
              className="hidden sm:inline-flex text-champagne-300 drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)]"
            />
          </div>

          <p className="text-[10px] sm:text-xs font-medium uppercase tracking-[0.26em] sm:tracking-[0.32em] text-champagne-200 mb-3 sm:mb-4">
            Thung Lũng Sơn Trà · Đà Nẵng
          </p>

          <h1
            className="font-display text-[32px] sm:text-5xl md:text-[58px] lg:text-[68px] font-medium text-ivory-50 leading-[1.1] sm:leading-[1.08] tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]"
            style={{ textWrap: 'balance' }}
          >
            Biệt Phủ Nghỉ Dưỡng{' '}
            <span className="block font-poetic italic font-medium text-royal-gold mt-1">
              Giữa Rừng Nguyên Sinh
            </span>
          </h1>

          <div className="my-4 sm:my-6">
            <RoyalOrnamentRule light />
          </div>

          <p className="text-[13px] sm:text-base lg:text-[17px] font-light text-ivory-100/90 max-w-2xl mx-auto leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] px-1 sm:px-0">
            Kiến trúc gỗ tếch cổ điển trải dọc 5 tầng cao độ, hồ bơi vô cực giữa tán cổ thụ và nghệ thuật phụng sự chuẩn 5 sao giữa đại ngàn xanh.
          </p>
        </div>

        {/* Royal Emerald Concierge Reservation Bar */}
        <div className="relative z-20 max-w-[1160px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleSearchSubmit}
            className="relative bg-[#091A13] rounded-md border border-champagne-400/45 shadow-[0_28px_72px_-12px_rgba(0,0,0,0.85)] p-2 sm:p-3"
          >
            {/* Delicate top champagne hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-8 sm:inset-x-10 h-px bg-gradient-to-r from-transparent via-champagne-300/80 to-transparent"
            />

            <div className="grid grid-cols-2 lg:grid-cols-12 lg:divide-x divide-champagne-400/20 items-center">
              {/* Check-in */}
              <div className="col-span-1 lg:col-span-3 px-3 sm:px-4 py-2.5 border-b border-r lg:border-b-0 lg:border-r-0 border-champagne-400/20 hover:bg-champagne-400/5 transition-colors">
                <label
                  htmlFor="hero-checkin"
                  className="block text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-champagne-300 mb-1"
                >
                  Nhận phòng
                </label>
                <div className="flex items-center gap-2 sm:gap-2.5 min-h-[32px]">
                  <CalendarIcon size={14} className="text-champagne-400 shrink-0 hidden sm:block" />
                  <input
                    id="hero-checkin"
                    type="date"
                    value={checkIn}
                    min={toDateInputValue(today)}
                    onChange={(e) => setCheckIn(e.target.value || null)}
                    className="w-full min-w-0 bg-transparent text-[13px] sm:text-sm font-medium text-ivory-50 tabular-nums outline-none [color-scheme:dark] cursor-pointer"
                  />
                </div>
              </div>

              {/* Check-out */}
              <div className="col-span-1 lg:col-span-3 px-3 sm:px-4 py-2.5 border-b lg:border-b-0 border-champagne-400/20 hover:bg-champagne-400/5 transition-colors">
                <label
                  htmlFor="hero-checkout"
                  className="block text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-champagne-300 mb-1"
                >
                  Trả phòng
                </label>
                <div className="flex items-center gap-2 sm:gap-2.5 min-h-[32px]">
                  <CalendarIcon size={14} className="text-champagne-400 shrink-0 hidden sm:block" />
                  <input
                    id="hero-checkout"
                    type="date"
                    value={checkOut}
                    min={checkIn || toDateInputValue(today)}
                    onChange={(e) => setCheckOut(e.target.value || null)}
                    className="w-full min-w-0 bg-transparent text-[13px] sm:text-sm font-medium text-ivory-50 tabular-nums outline-none [color-scheme:dark] cursor-pointer"
                  />
                </div>
              </div>

              {/* Guests */}
              <div className="col-span-1 lg:col-span-2 px-3 sm:px-4 py-2.5 border-r lg:border-r-0 border-champagne-400/20 hover:bg-champagne-400/5 transition-colors">
                <label
                  htmlFor="hero-guests"
                  className="block text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-champagne-300 mb-1"
                >
                  Số khách
                </label>
                <div className="flex items-center gap-2 sm:gap-2.5 min-h-[32px]">
                  <UsersIcon size={14} className="text-champagne-400 shrink-0" />
                  <select
                    id="hero-guests"
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full min-w-0 bg-transparent text-[13px] sm:text-sm font-medium text-ivory-50 outline-none cursor-pointer [&>option]:bg-[#091A13] [&>option]:text-ivory-50"
                  >
                    {[1, 2, 3, 4, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} khách
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Room Type */}
              <div className="col-span-1 lg:col-span-2 px-3 sm:px-4 py-2.5 hover:bg-champagne-400/5 transition-colors">
                <label
                  htmlFor="hero-room-type"
                  className="block text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-champagne-300 mb-1"
                >
                  Hạng dinh thự
                </label>
                <div className="flex items-center min-h-[32px]">
                  <select
                    id="hero-room-type"
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value || null)}
                    className="w-full min-w-0 bg-transparent text-[13px] sm:text-sm font-medium text-ivory-50 outline-none cursor-pointer truncate [&>option]:bg-[#091A13] [&>option]:text-ivory-50"
                  >
                    <option value="">Tất cả hạng</option>
                    {roomTypeCodes.map((rt) => (
                      <option key={rt.code} value={rt.code}>
                        {rt.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Primary Royal Gold Submit CTA */}
              <div className="col-span-2 lg:col-span-2 lg:pl-3 pt-2 lg:pt-0">
                <button
                  type="submit"
                  className="w-full min-h-[48px] py-3.5 lg:py-4 px-5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] font-bold text-xs uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-gold-glow"
                >
                  <SearchIcon size={14} />
                  <span>Tìm phòng</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Royal Emerald Heritage Interlude Band */}
      <div className="bg-[#06120D] text-ivory-100 border-y border-champagne-400/25">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-champagne-400/20 text-center">
          <div className="pb-5 sm:pb-0 sm:px-4 lg:px-8 space-y-1.5">
            <div className="font-display text-xl sm:text-2xl lg:text-3xl font-medium text-royal-gold">
              V Tầng Cao Độ
            </div>
            <p className="text-xs sm:text-[13px] text-ivory-200/75 leading-relaxed max-w-xs mx-auto">
              Từ suối khoáng nguyên sinh tầng trệt đến dinh thự trên đỉnh mây
            </p>
          </div>
          <div className="py-5 sm:py-0 sm:px-4 lg:px-8 space-y-1.5">
            <div className="font-display text-xl sm:text-2xl lg:text-3xl font-medium text-royal-gold tabular-nums">
              {availableCount} Dinh Thự Sẵn Sàng
            </div>
            <p className="text-xs sm:text-[13px] text-ivory-200/75 leading-relaxed max-w-xs mx-auto">
              Mỗi tầng 4–5 không gian riêng tư tuyệt đối{isLive ? ' · Cập nhật trực tuyến' : ''}
            </p>
          </div>
          <div className="pt-5 sm:pt-0 sm:px-4 lg:px-8 space-y-1.5">
            <div className="font-display text-xl sm:text-2xl lg:text-3xl font-medium text-royal-gold">
              Quản Gia Riêng 24/7
            </div>
            <p className="text-xs sm:text-[13px] text-ivory-200/75 leading-relaxed max-w-xs mx-auto">
              Đưa đón xe sang, bữa sáng thượng hạng và ẩm thực phục vụ tận hiên riêng
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
