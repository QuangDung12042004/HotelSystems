import React from 'react';
import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { toDateInputValue } from '../../../utils/format';
import {
  BotanicalLineArtFrame,
  ForestBirdsOverlay,
  ForestMistOverlay,
  ForestSunbeamsOverlay,
} from '../../../components/ForestAtmosphere';
import {
  ArrowRightIcon,
  CalendarIcon,
  LeafIcon,
  MapPinIcon,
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
    <section
      id="top"
      className="relative min-h-screen flex flex-col justify-between pt-24 pb-20 lg:pb-24 bg-forest-950 overflow-hidden"
    >
      {/* Full-bleed Enchanted Forest Sanctuary Photo + Lightweight GPU Atmosphere */}
      <div className="absolute inset-0 overflow-hidden bg-forest-950">
        <img
          src="/images/forest-hero.jpg"
          alt="ASA Grand Luxury Forest Sanctuary"
          className="w-full h-full object-cover object-center animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-forest-950/75 via-forest-950/35 to-forest-950/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-950/85 via-forest-900/35 to-transparent" />
        <div className="sanctuary-grain absolute inset-0 opacity-35 pointer-events-none" />

        <ForestSunbeamsOverlay />
        <BotanicalLineArtFrame variant="dark" />
        <ForestBirdsOverlay theme="light" density="hero" />
        <ForestMistOverlay tone="dark" />
      </div>

      {/* Hero Editorial Content */}
      <div className="relative z-10 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 lg:pt-20 my-auto">
        <div className="max-w-2xl space-y-5 animate-fade-up">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-forest-900/75 border border-champagne-400/35 text-champagne-200 text-xs font-semibold">
              <LeafIcon size={13} className="text-champagne-400" />
              CHƯƠNG I · 5-Star Forest Sanctuary
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {availableCount} phòng trống giữa rừng {isLive ? '· Trực tuyến' : ''}
            </span>
          </div>

          <p className="font-poetic italic text-lg sm:text-xl text-champagne-200/95 tracking-wide">
            “Nơi sương sớm chạm khẽ tán thông, và thời gian dịu dàng lắng đọng.”
          </p>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold text-white leading-[1.08] tracking-tight">
            Lạc bước vào khu rừng nguyên sinh, chạm đến{' '}
            <span className="font-poetic italic font-semibold text-champagne-300">
              đẳng cấp thượng lưu
            </span>
            .
          </h1>

          <p className="text-base sm:text-lg text-ivory-200/90 max-w-xl leading-relaxed">
            Ẩn mình giữa thung lũng thông xanh và ánh bình minh xuyên tán lá, ASA Grand kiến tạo những biệt thự gỗ tếch biệt lập, hồ bơi vô cực và ẩm thực rừng đêm tinh tế.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm text-ivory-200/90">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon size={15} className="text-champagne-400" />
              88 Cung đường Thông Xanh · Thung lũng Sơn Trà
            </span>
            <a
              href="#rooms"
              className="inline-flex items-center gap-1.5 text-champagne-300 hover:text-champagne-200 font-semibold transition"
            >
              Mở trang Biệt thự &amp; Phòng
              <ArrowRightIcon size={14} />
            </a>
          </div>
        </div>

        {/* Floating Booking Search Bar (URL-synced via nuqs, lightweight surface) */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-10 lg:mt-14 bg-ivory-50/95 rounded-2xl sm:rounded-3xl border border-champagne-400/35 shadow-elevated p-4 sm:p-5 lg:p-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
            {/* Check-in Date */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-forest-800/70 mb-1.5">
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
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-ivory-200 bg-white focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15 text-sm font-semibold text-obsidian-900 tabular-nums outline-none transition"
                />
              </div>
            </div>

            {/* Check-out Date */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-forest-800/70 mb-1.5">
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
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-ivory-200 bg-white focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15 text-sm font-semibold text-obsidian-900 tabular-nums outline-none transition"
                />
              </div>
            </div>

            {/* Guests */}
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-forest-800/70 mb-1.5">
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
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-ivory-200 bg-white focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15 text-sm font-semibold text-obsidian-900 outline-none transition cursor-pointer"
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
              <label className="block text-[11px] font-bold uppercase tracking-wider text-forest-800/70 mb-1.5">
                Hạng phòng
              </label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value || null)}
                className="w-full px-3.5 py-3 rounded-xl border border-ivory-200 bg-white focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15 text-sm font-semibold text-obsidian-900 outline-none transition cursor-pointer"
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
                className="btn-gold-shimmer w-full py-3 px-4 rounded-xl bg-forest-900 hover:bg-forest-800 text-white font-semibold text-sm shadow-soft transition flex items-center justify-center gap-2"
              >
                <SearchIcon size={16} className="text-champagne-400" />
                Tìm phòng
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Scroll-to-Open Next Forest Chapter Cue */}
      <div className="relative z-10 mt-8 flex justify-center">
        <a
          href="#rooms"
          className="group inline-flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-semibold text-champagne-200/85 hover:text-champagne-300 transition"
        >
          <span>Cuộn xuống để mở chương tiếp theo</span>
          <span className="relative w-px h-8 bg-white/20 overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-3.5 bg-gradient-to-b from-transparent via-champagne-400 to-champagne-200 animate-scroll-thread" />
          </span>
        </a>
      </div>
    </section>
  );
};
