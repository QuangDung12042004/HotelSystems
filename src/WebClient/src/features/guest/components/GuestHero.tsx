import React from 'react';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { toDateInputValue } from '../../../utils/format';
import {
  ArrowRightIcon,
  CalendarIcon,
  MapPinIcon,
  SearchIcon,
  StarIcon,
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
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  // Đồng bộ thanh tìm phòng của khách hàng trực tiếp lên URL qua nuqs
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = document.getElementById('rooms');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section id="top" className="relative pt-20 pb-24 lg:pb-32">
      {/* Full-bleed Twilight Coastal Resort Photo */}
      <div className="absolute inset-0 bottom-16 lg:bottom-20 overflow-hidden bg-obsidian-950">
        <img
          src="/images/hero-resort.jpg"
          alt="ASA Grand Coastal Luxury Resort"
          className="w-full h-full object-cover object-center scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-obsidian-950/70 via-obsidian-950/45 to-obsidian-950/85" />
        <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950/80 via-obsidian-950/30 to-transparent" />
      </div>

      {/* Hero Editorial Content */}
      <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24">
        <div className="max-w-2xl space-y-6 animate-fade-up">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-champagne-200 text-xs font-semibold">
              <span className="flex items-center text-champagne-400">
                <StarIcon size={12} fill="currentColor" />
              </span>
              5-Star Boutique Coastal Resort
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 backdrop-blur-md border border-emerald-400/25 text-emerald-200 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {availableCount} phòng sẵn sàng đón khách {isLive ? '· Trực tuyến' : ''}
            </span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold text-white leading-[1.1] tracking-tight">
            Nơi bình yên giao hòa cùng{' '}
            <span className="text-champagne-300">đẳng cấp thượng lưu</span>.
          </h1>

          <p className="text-base sm:text-lg text-slate-200/90 max-w-xl leading-relaxed">
            Trải nghiệm kỳ nghỉ đáng nhớ bên bờ biển với hạng phòng hướng vịnh tinh tế, hồ bơi vô cực tầng thượng và đặt phòng xác nhận ngay lập tức.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm text-slate-200/85">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon size={15} className="text-champagne-400" />
              88 Đại lộ Võ Nguyên Giáp · Bãi biển Mỹ Khê
            </span>
            <a
              href="#rooms"
              className="inline-flex items-center gap-1.5 text-champagne-300 hover:text-champagne-200 font-semibold transition"
            >
              Khám phá bộ sưu tập phòng
              <ArrowRightIcon size={14} />
            </a>
          </div>
        </div>

        {/* Floating Booking Search Bar (URL-synced via nuqs) */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-12 lg:mt-16 bg-white rounded-2xl sm:rounded-3xl border border-ivory-200 shadow-elevated p-4 sm:p-5 lg:p-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
            {/* Check-in Date */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Ngày nhận phòng
              </label>
              <div className="relative">
                <CalendarIcon
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-600 pointer-events-none"
                />
                <input
                  type="date"
                  value={checkIn}
                  min={toDateInputValue(today)}
                  onChange={(e) => setCheckIn(e.target.value || null)}
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 text-sm font-semibold text-obsidian-900 tabular-nums outline-none transition"
                />
              </div>
            </div>

            {/* Check-out Date */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Ngày trả phòng
              </label>
              <div className="relative">
                <CalendarIcon
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-600 pointer-events-none"
                />
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn || toDateInputValue(today)}
                  onChange={(e) => setCheckOut(e.target.value || null)}
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 text-sm font-semibold text-obsidian-900 tabular-nums outline-none transition"
                />
              </div>
            </div>

            {/* Guests */}
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Số khách
              </label>
              <div className="relative">
                <UsersIcon
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-champagne-600 pointer-events-none"
                />
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 text-sm font-semibold text-obsidian-900 outline-none transition cursor-pointer"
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
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Hạng phòng
              </label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value || null)}
                className="w-full px-3.5 py-3 rounded-xl border border-ivory-200 bg-ivory-50/70 focus:bg-white focus:border-obsidian-900 focus:ring-2 focus:ring-obsidian-900/10 text-sm font-semibold text-obsidian-900 outline-none transition cursor-pointer"
              >
                <option value="">Tất cả hạng</option>
                {roomTypeCodes.map((rt) => (
                  <option key={rt.code} value={rt.code}>
                    {rt.code} — {rt.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Button */}
            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 text-white font-semibold text-sm shadow-soft transition flex items-center justify-center gap-2"
              >
                <SearchIcon size={16} className="text-champagne-400" />
                Tìm phòng
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
};
