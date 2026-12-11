import React, { useState } from 'react';
import { useAppDispatch } from '../../../store';
import { openConciergeModal } from '../../../store/guestSlice';
import { ScrollReveal } from '../../../components/ScrollReveal';
import { ParallaxFrame } from '../../../components/ParallaxFrame';
import {
  ForestChapterDivider,
  RoyalOrnamentRule,
} from '../../../components/ForestAtmosphere';
import { ArrowRightIcon, ClockIcon, LeafIcon, MapPinIcon } from '../../../components/Icons';

interface RitualMoment {
  id: string;
  time: string;
  period: string;
  title: string;
  subtitle: string;
  elevation: string;
  climate: string;
  sensoryNote: string;
  description: string;
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaAction: 'rooms' | 'dining' | 'spa';
}

const RITUAL_MOMENTS: RitualMoment[] = [
  {
    id: 'dawn',
    time: '06:00',
    period: 'Bình minh',
    title: 'Săn mây đỉnh đồi & Trà cổ thụ Sơn Trà',
    subtitle: 'Khi biển mây còn vương trên vòm gỗ tếch tầng 5',
    elevation: 'Cao độ +48m · Đỉnh đồi Hoàng gia',
    climate: '21°C · Sương sớm thanh khiết',
    sensoryNote: 'Hương trà Shan Tuyết ấm, tiếng chim rừng và nắng đầu ngày',
    description:
      'Mở rộng vách kính trên tầng mây để đón những tia nắng đầu tiên xuyên qua tán thông cổ thụ. Quản gia riêng chuẩn bị khay trà cổ thụ nóng hổi và bánh ngọt nướng lò ngay trên ban công riêng.',
    image: '/images/room-f5-horizon.jpg',
    imageAlt: 'Không gian penthouse săn mây bình minh giữa rừng nguyên sinh Sơn Trà',
    ctaLabel: 'Khám phá tầng biển mây',
    ctaAction: 'rooms',
  },
  {
    id: 'morning',
    time: '10:00',
    period: 'Giữa sáng',
    title: 'Ngâm khoáng Onsen & Thảo mộc ven suối',
    subtitle: 'Tĩnh tại giữa vườn dương xỉ và tiếng nước róc rách',
    elevation: 'Cao độ +0m · Suối đá nguyên sinh',
    climate: '24°C · Nắng xuyên tán lá',
    sensoryNote: 'Tinh dầu sả rừng, lá ngải cứu ấm và hơi khoáng núi lửa',
    description:
      'Thả lỏng cơ thể trong bồn đá bazan khoáng nóng lộ thiên giữa vườn rêu tầng trệt, tiếp nối bằng liệu trình trị liệu thảo mộc bản địa giúp phục hồi trọn vẹn năng lượng tự nhiên.',
    image: '/images/room-sanctuary-zen.jpg',
    imageAlt: 'Bồn tắm khoáng nóng Onsen bằng đá nguyên khối giữa vườn dương xỉ',
    ctaLabel: 'Đặt lịch ASA Herbal Spa',
    ctaAction: 'spa',
  },
  {
    id: 'afternoon',
    time: '16:30',
    period: 'Chiều muộn',
    title: 'Trà chiều giữa hồ bơi vô cực tầng tán lá',
    subtitle: 'Ánh hoàng hôn nhuộm vàng mặt nước ngọc lục bảo',
    elevation: 'Cao độ +24m · Tầng đỉnh tán',
    climate: '25°C · Gió thung lũng dịu mát',
    sensoryNote: 'Vị mật ong rừng, bánh hạnh nhân ấm và tiếng lá thông reo',
    description:
      'Khi nắng chiều dịu xuống trên triền núi, mặt hồ bơi vô cực vươn mình giữa ngọn cây trở nên phẳng lặng như gương — khoảnh khắc trọn vẹn nhất cho tiệc trà chiều thượng hạng.',
    image: '/images/forest-pool-day.jpg',
    imageAlt: 'Hồ bơi vô cực giữa tán rừng nguyên sinh trong ánh nắng chiều dịu',
    ctaLabel: 'Đặt bàn trà chiều',
    ctaAction: 'dining',
  },
  {
    id: 'evening',
    time: '19:30',
    period: 'Bữa tối',
    title: 'Bàn tiệc ánh nến tại Forest Pavilion',
    subtitle: 'Thực đơn theo mùa kết hợp hải sản tươi Mỹ Khê',
    elevation: 'Cao độ +12m · Nhà hàng rừng đêm',
    climate: '22°C · Lộng gió núi đêm',
    sensoryNote: 'Hương gỗ tuyết tùng, rượu vang ủ gỗ sồi và ánh lồng đèn đồng',
    description:
      'Không gian gỗ tếch chỉ giới hạn 28 chỗ ngồi riêng tư dưới ánh lồng đèn ấm áp. Bếp trưởng trình diễn thực đơn tuyển chọn mỗi tối cùng danh mục rượu vang quý.',
    image: '/images/dining-forest-pavilion.jpg',
    imageAlt: 'Nhà hàng gỗ ánh nến ấm cúng giữa rừng đêm tại ASA Grand',
    ctaLabel: 'Đặt bàn bữa tối ánh nến',
    ctaAction: 'dining',
  },
  {
    id: 'night',
    time: '21:30',
    period: 'Đêm sao',
    title: 'Lửa trại tầng mây & Ngắm sao đại ngàn',
    subtitle: 'Bản giao hưởng tĩnh lặng của rừng đêm Sơn Trà',
    elevation: 'Cao độ +48m · Sân hố lửa Sky Villa',
    climate: '19°C · Bầu trời quang sao',
    sensoryNote: 'Hương củi thông tí tách, tiếng côn trùng rừng và rượu ấm',
    description:
      'Quây quần bên hố lửa tròn điêu khắc giữa mặt nước tầng thượng, ngắm bầu trời đầy sao không khói bụi thành phố trước khi chìm vào giấc ngủ sâu trong mùi tinh dầu gỗ rừng.',
    image: '/images/room-f5-villa.jpg',
    imageAlt: 'Biệt thự đỉnh đồi với hồ bơi vô cực và hố lửa tròn lúc đêm xuống',
    ctaLabel: 'Chọn biệt thự đỉnh mây',
    ctaAction: 'rooms',
  },
];

export const SanctuaryRitualTimeline: React.FC = () => {
  const dispatch = useAppDispatch();
  const [activeIdx, setActiveIdx] = useState(0);
  const current = RITUAL_MOMENTS[activeIdx] ?? RITUAL_MOMENTS[0];

  const handleAction = (action: RitualMoment['ctaAction']) => {
    if (action === 'dining') {
      dispatch(openConciergeModal('dining'));
      return;
    }
    if (action === 'spa') {
      dispatch(openConciergeModal('spa'));
      return;
    }
    const roomsEl = document.getElementById('rooms');
    roomsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative py-16 sm:py-24 lg:py-28 bg-[#091A13] text-ivory-100 border-y border-champagne-400/25 overflow-hidden">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
        {/* Header */}
        <ScrollReveal variant="unfold">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3.5 max-w-2xl">
              <ForestChapterDivider
                roman="IV · B"
                label="Nhật ký 24 giờ giữa đại ngàn"
                light
              />
              <h2
                className="font-display text-[28px] sm:text-4xl lg:text-[44px] font-medium text-ivory-50 leading-[1.14] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Một ngày trọn vẹn{' '}
                <span className="font-poetic italic font-medium text-royal-gold">
                  theo nhịp thở thiên nhiên
                </span>
              </h2>
            </div>
            <div className="flex flex-col lg:items-end gap-2">
              <RoyalOrnamentRule light className="w-28" />
              <p className="text-xs sm:text-sm text-ivory-200/75 max-w-sm lg:text-right leading-relaxed">
                Chạm vào từng mốc giờ để cảm nhận hành trình từ sương sớm trên đỉnh mây đến ánh lửa trại giữa rừng đêm.
              </p>
            </div>
          </div>
        </ScrollReveal>

        {/* Interactive 5-Slot Time Selector */}
        <div
          role="tablist"
          aria-label="Chọn khung giờ trong ngày tại khu nghỉ dưỡng"
          className="flex flex-nowrap lg:grid lg:grid-cols-5 gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1"
        >
          {RITUAL_MOMENTS.map((moment, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={moment.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIdx(idx)}
                className={`shrink-0 min-w-[156px] lg:min-w-0 text-left px-4 py-3.5 rounded-sm border transition-colors duration-200 ${
                  active
                    ? 'bg-[#0F291E] border-champagne-300/80 shadow-soft'
                    : 'bg-[#06120D]/80 border-champagne-400/20 hover:border-champagne-400/55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      active ? 'text-champagne-200' : 'text-champagne-400/75'
                    }`}
                  >
                    {moment.time}
                  </span>
                  <span
                    className={`text-[10px] uppercase tracking-[0.14em] whitespace-nowrap ${
                      active ? 'text-champagne-300 font-semibold' : 'text-ivory-200/55'
                    }`}
                  >
                    {moment.period}
                  </span>
                </div>
                <div
                  className={`mt-1.5 text-xs font-medium truncate ${
                    active ? 'text-ivory-50' : 'text-ivory-200/70'
                  }`}
                >
                  {moment.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Moment Showcase */}
        <div
          key={current.id}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch animate-fade-up"
        >
          {/* Editorial Parallax Photography */}
          <div className="lg:col-span-7 relative rounded-md overflow-hidden border border-champagne-400/35 bg-[#06120D] min-h-[280px] sm:min-h-[380px] lg:min-h-[430px] shadow-elevated">
            <ParallaxFrame amplitude={16} className="w-full h-full">
              <img
                src={current.image}
                alt={current.imageAlt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </ParallaxFrame>
            <div className="absolute inset-0 bg-gradient-to-t from-[#06120D]/90 via-[#06120D]/20 to-transparent pointer-events-none" />
            <div className="absolute inset-3 border border-champagne-300/25 pointer-events-none" />

            <div className="absolute bottom-5 left-5 right-5 sm:bottom-6 sm:left-6 sm:right-6 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-champagne-300 font-semibold tabular-nums">
                  <ClockIcon size={13} />
                  <span>
                    {current.time} · {current.period}
                  </span>
                </div>
                <p className="font-poetic italic text-base sm:text-xl text-ivory-50 mt-1">
                  “{current.subtitle}”
                </p>
              </div>
              <div className="text-[11px] text-champagne-200/90 tabular-nums text-right">
                {current.climate}
              </div>
            </div>
          </div>

          {/* Poetic Narrative & Action */}
          <div className="lg:col-span-5 rounded-md bg-[#0B1D16] border border-champagne-400/30 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-champagne-300 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MapPinIcon size={13} />
                  {current.elevation}
                </span>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-medium text-ivory-50 leading-snug">
                {current.title}
              </h3>

              <p className="text-sm text-ivory-200/80 leading-relaxed">
                {current.description}
              </p>

              <div className="pt-4 border-t border-champagne-400/20 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] text-champagne-300 font-semibold">
                  <LeafIcon size={13} />
                  <span>Cảm quan tự nhiên</span>
                </div>
                <p className="font-poetic italic text-base sm:text-lg text-champagne-200/90 leading-relaxed">
                  {current.sensoryNote}
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-champagne-400/20 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-ivory-200/60 tabular-nums">
                Khoảnh khắc {activeIdx + 1} / {RITUAL_MOMENTS.length}
              </div>
              <button
                type="button"
                onClick={() => handleAction(current.ctaAction)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap shadow-gold-glow transition-colors"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
