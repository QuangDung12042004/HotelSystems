import React from 'react';
import { ScrollReveal } from '../../../components/ScrollReveal';
import {
  ForestChapterDivider,
  RoyalOrnamentRule,
} from '../../../components/ForestAtmosphere';
import {
  ArrowRightIcon,
  CarIcon,
  CompassIcon,
  LeafIcon,
  MapPinIcon,
} from '../../../components/Icons';

const ARRIVAL_ROUTES = [
  {
    destination: 'Sân bay Quốc tế Đà Nẵng (DAD)',
    distance: '18 km',
    duration: '25 phút',
    note: 'Xe Limousine riêng đưa đón tận sảnh VIP',
  },
  {
    destination: 'Bãi biển Mỹ Khê & Cung đường Hoàng Sa',
    distance: '9.5 km',
    duration: '15 phút',
    note: 'Tuyến ven biển ngoạn mục ôm chân bán đảo',
  },
  {
    destination: 'Chùa Linh Ứng · Bãi Bụt Sơn Trà',
    distance: '4.2 km',
    duration: '8 phút',
    note: 'Xuyên qua cung đường rừng nguyên sinh rợp bóng thông',
  },
  {
    destination: 'Trung tâm Sông Hàn & Cầu Rồng',
    distance: '13 km',
    duration: '20 phút',
    note: 'Xe riêng đưa đón theo lịch trình cá nhân 24/7',
  },
];

export const SanctuaryArrivalSection: React.FC = () => {
  return (
    <div className="relative py-16 sm:py-20 lg:py-24 bg-[#FAF6EE] text-forest-950 border-t border-champagne-500/30">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Topographic Son Tra Sanctuary Card & Micro-Climate */}
          <ScrollReveal variant="unfold" className="lg:col-span-5 flex flex-col">
            <div className="relative flex-1 rounded-md bg-[#091A13] text-ivory-100 border border-champagne-400/35 p-6 sm:p-8 flex flex-col justify-between overflow-hidden shadow-elevated">
              {/* Architectural Topographic Contour Artwork */}
              <svg
                viewBox="0 0 420 260"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-8 w-[340px] h-[220px] opacity-25"
              >
                <path
                  d="M20 240 C95 190 155 150 230 145 C305 140 355 90 410 40"
                  stroke="#DFC793"
                  strokeWidth="1"
                />
                <path
                  d="M10 215 C90 162 160 120 235 112 C310 104 358 64 415 18"
                  stroke="#C8A253"
                  strokeWidth="0.9"
                />
                <path
                  d="M45 255 C120 210 185 178 260 172 C325 166 370 125 418 82"
                  stroke="#C8A253"
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
                <circle cx="242" cy="112" r="26" stroke="#DFC793" strokeWidth="0.8" opacity="0.6" />
                <circle cx="242" cy="112" r="46" stroke="#C8A253" strokeWidth="0.6" opacity="0.4" />
                <circle cx="242" cy="112" r="4.5" fill="#DFC793" />
              </svg>

              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-champagne-300 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <CompassIcon size={14} />
                    <span>Tọa độ Sơn Trà</span>
                  </span>
                  <span className="font-mono text-champagne-200/85 tabular-nums">
                    16°06&apos;N · 108°16&apos;E
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="font-display text-2xl sm:text-3xl font-medium text-ivory-50 leading-snug">
                    Khí hậu rừng núi{' '}
                    <span className="font-poetic italic text-royal-gold">
                      mát lành bốn mùa
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-ivory-200/75 leading-relaxed">
                    Ẩn mình trên triền đông bán đảo Sơn Trà, nơi khí biển giao hòa cùng hơi sương đại ngàn giữ nhiệt độ luôn dịu nhẹ hơn trung tâm thành phố từ 4–6°C.
                  </p>
                </div>

                {/* Micro-climate clean editorial stats */}
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-champagne-400/25">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ivory-200/60">
                      Nhiệt độ rừng
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-medium text-champagne-200 tabular-nums mt-1">
                      21–25°C
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ivory-200/60">
                      Cao độ triền
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-medium text-champagne-200 tabular-nums mt-1">
                      +280m
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ivory-200/60">
                      Độ phủ xanh
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-medium text-champagne-200 tabular-nums mt-1">
                      92%
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-6 pt-4 border-t border-champagne-400/20 flex items-center gap-2 text-xs text-champagne-200/85">
                <LeafIcon size={14} className="text-champagne-300 shrink-0" />
                <span>88 Cung đường Thông Xanh, Thung lũng Sơn Trà, Đà Nẵng</span>
              </div>
            </div>
          </ScrollReveal>

          {/* Right: Private Limousine Arrival Ledger */}
          <ScrollReveal variant="unfold" delayMs={70} className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3.5">
              <ForestChapterDivider roman="V · B" label="Hành trình đến Biệt Phủ" />
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <h2
                  className="font-display text-[26px] sm:text-4xl font-medium text-forest-950 leading-[1.15] tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Kết nối riêng tư{' '}
                  <span className="font-poetic italic font-medium text-champagne-700">
                    từ phố biển lên đại ngàn
                  </span>
                </h2>
                <RoyalOrnamentRule className="w-24 sm:w-28 shrink-0" />
              </div>
            </div>

            <div className="divide-y divide-champagne-500/30 border-y border-champagne-500/35">
              {ARRIVAL_ROUTES.map((route) => (
                <div
                  key={route.destination}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 font-display text-base sm:text-lg font-medium text-forest-950">
                      <MapPinIcon size={14} className="text-champagne-700 shrink-0" />
                      <span>{route.destination}</span>
                    </div>
                    <p className="text-xs text-forest-900/65 pl-5">{route.note}</p>
                  </div>
                  <div className="flex items-center gap-3 pl-5 sm:pl-0 shrink-0 tabular-nums">
                    <span className="text-xs font-mono text-forest-900/65">{route.distance}</span>
                    <span aria-hidden="true" className="text-champagne-600/60">
                      ◆
                    </span>
                    <span className="font-display text-base font-semibold text-forest-950 whitespace-nowrap">
                      {route.duration}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs text-forest-900/75">
                <CarIcon size={16} className="text-champagne-700 shrink-0" />
                <span>
                  Hạng phòng Tầng 4 &amp; Tầng 5 được tặng kèm xe Limousine đón tiễn sân bay riêng.
                </span>
              </div>
              <a
                href="#rooms"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 border border-champagne-400/40 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap transition-colors shrink-0"
              >
                <span>Chọn phòng &amp; Đặt xe đón</span>
                <ArrowRightIcon size={13} />
              </a>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
};
