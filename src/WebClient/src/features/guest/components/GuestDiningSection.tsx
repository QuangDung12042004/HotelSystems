import React, { useMemo, useState } from 'react';
import { useAppDispatch } from '../../../store';
import { openConciergeModal } from '../../../store/guestSlice';
import { usePublicPosMenuQuery } from '../api/guestQueries';
import { formatVndCompact } from '../../../utils/format';
import { ScrollReveal } from '../../../components/ScrollReveal';
import { ParallaxFrame } from '../../../components/ParallaxFrame';
import {
  ForestChapterDivider,
  RoyalOrnamentRule,
} from '../../../components/ForestAtmosphere';
import { ArrowRightIcon, RefreshIcon } from '../../../components/Icons';

interface SignatureSpotlight {
  title: string;
  subtitle: string;
  category: string;
  priceLabel: string;
  image: string;
  alt: string;
}

const SIGNATURE_SPOTLIGHTS: SignatureSpotlight[] = [
  {
    title: 'Tôm Hùm Nướng Bơ Tỏi Mỹ Khê',
    subtitle: 'Bơ Pháp · Tiêu xanh Phú Quốc · Lá vàng thực phẩm',
    category: 'Hải sản',
    priceLabel: '680k',
    image: '/images/dining-signature-lobster.jpg',
    alt: 'Tôm hùm nướng bơ tỏi Mỹ Khê trình bày chuẩn Michelin tại ASA Forest Dining',
  },
  {
    title: 'Cocktail ASA Sunset Signature',
    subtitle: 'Rum ủ gỗ sồi · Chanh dây · Hương thảo hun khói',
    category: 'Đồ uống',
    priceLabel: '165k',
    image: '/images/dining-signature-cocktail.jpg',
    alt: 'Ly Cocktail ASA Sunset Signature trên quầy đá cẩm thạch xanh đêm',
  },
];

export const GuestDiningSection: React.FC = () => {
  const dispatch = useAppDispatch();
  const { data, isLoading, isError, refetch } = usePublicPosMenuQuery();
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const items = useMemo(() => data?.items ?? [], [data]);
  const isLive = data?.isLive ?? false;

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return ['Tất cả', ...Array.from(set)];
  }, [items]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'Tất cả') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [items, selectedCategory]);

  const handleSelectSpotlightCategory = (category: string) => {
    if (categories.includes(category)) {
      setSelectedCategory(category);
    } else {
      setSelectedCategory('Tất cả');
    }
    const folioEl = document.getElementById('asa-dining-menu-folio');
    folioEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="relative py-16 sm:py-24 lg:py-32 bg-[#07140F] text-ivory-100 overflow-hidden border-y border-champagne-400/25">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        {/* Royal Dining Header */}
        <ScrollReveal variant="unfold">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-8">
            <div className="space-y-3.5 sm:space-y-4 max-w-2xl">
              <ForestChapterDivider roman="III" label="ASA Forest Dining & Sky Lounge" light />
              <h2
                className="font-display text-[28px] sm:text-4xl lg:text-[48px] font-medium text-ivory-50 leading-[1.14] sm:leading-[1.12] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Tinh hoa ẩm thực{' '}
                <span className="font-poetic italic font-medium text-royal-gold">
                  giữa rừng đêm tĩnh lặng
                </span>
              </h2>
              <p className="text-sm sm:text-[15px] text-ivory-200/80 leading-relaxed max-w-xl">
                Bàn tiệc ánh nến bên hiên gỗ nhìn ra thung lũng sương mù — thực đơn đồng bộ trực tiếp từ bếp nhà hàng và hỗ trợ phục vụ tận biệt thự 24/7.
              </p>
            </div>

            <div className="flex flex-col lg:items-end gap-2 lg:pb-1">
              <RoyalOrnamentRule light className="w-28 sm:w-32" />
              <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 text-xs text-ivory-200/75 tabular-nums">
                <span className="text-champagne-300 font-medium">
                  {isError
                    ? 'Đang tạm bảo trì thực đơn'
                    : isLive
                    ? 'Đồng bộ trực tiếp bếp POS'
                    : 'Thực đơn tuyển chọn'}
                </span>
                <span aria-hidden="true" className="text-champagne-400/50">
                  ◆
                </span>
                <span>Bữa tối 18:00 – 22:30</span>
                <span aria-hidden="true" className="text-champagne-400/50">
                  ◆
                </span>
                <span>Room Service 24/7</span>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Asymmetric Culinary Photography Showcase */}
        <ScrollReveal variant="curtain" delayMs={60}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-stretch">
            {/* Hero Dining Pavilion Portrait */}
            <div className="lg:col-span-7 relative min-h-[290px] sm:min-h-[380px] lg:min-h-[430px] rounded-md overflow-hidden bg-[#0B1D16] border border-champagne-400/35 shadow-elevated group">
              {!failedImages.pavilion ? (
                <ParallaxFrame amplitude={16} className="w-full h-full">
                  <img
                    src="/images/dining-forest-pavilion.jpg"
                    alt="Không gian nhà hàng gỗ ánh nến giữa rừng đêm tại ASA Grand"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((p) => ({ ...p, pavilion: true }))}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </ParallaxFrame>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-forest-800 via-forest-900 to-[#06120D]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#06120D]/95 via-[#06120D]/30 to-[#06120D]/20 pointer-events-none" />
              <div className="absolute inset-2.5 sm:inset-3.5 border border-champagne-300/25 pointer-events-none" />

              <div className="absolute inset-x-5 sm:inset-x-8 bottom-5 sm:bottom-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1 sm:space-y-1.5 max-w-md">
                  <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.2em] font-semibold text-champagne-300">
                    Forest Pavilion · 28 chỗ ngồi riêng tư
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl lg:text-[30px] font-medium text-ivory-50 leading-snug">
                    Bữa tối dưới ánh lồng đèn
                  </h3>
                  <p className="font-poetic italic text-sm sm:text-lg text-champagne-200/90">
                    “Hương gỗ thông, tiếng gió thung lũng và thực đơn theo mùa từ bếp trưởng.”
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dispatch(openConciergeModal('dining'))}
                  className="self-start sm:self-end min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap shadow-gold-glow shrink-0"
                >
                  <span>Đặt bàn ánh nến</span>
                  <ArrowRightIcon size={13} />
                </button>
              </div>
            </div>

            {/* Right Column: Two Chef's Signature Dish Spotlights */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5 sm:gap-6 lg:gap-7">
              {SIGNATURE_SPOTLIGHTS.map((spot) => {
                const isSelected = selectedCategory === spot.category;
                return (
                  <button
                    key={spot.title}
                    type="button"
                    onClick={() => handleSelectSpotlightCategory(spot.category)}
                    className={`group text-left rounded-md overflow-hidden border transition-colors duration-300 bg-[#0B1D16] flex flex-col lg:flex-row items-stretch contain-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-400 shadow-soft ${
                      isSelected
                        ? 'border-champagne-300/80'
                        : 'border-champagne-400/30 hover:border-champagne-300/70'
                    }`}
                  >
                    <div className="relative lg:w-[44%] aspect-[16/10] sm:aspect-[4/3] lg:aspect-auto shrink-0 overflow-hidden bg-[#06120D]">
                      {!failedImages[spot.image] ? (
                        <img
                          src={spot.image}
                          alt={spot.alt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((p) => ({ ...p, [spot.image]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-forest-800 to-[#06120D]" />
                      )}
                      <div className="absolute inset-2 border border-champagne-300/25 pointer-events-none" />
                    </div>

                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5 sm:space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] uppercase tracking-[0.14em] sm:tracking-[0.16em] text-champagne-300">
                          <span>Đặc trưng · {spot.category}</span>
                          <span className="font-mono font-semibold tabular-nums text-champagne-200 text-xs">
                            {spot.priceLabel}
                          </span>
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-medium text-ivory-50 group-hover:text-champagne-200 transition-colors leading-snug">
                          {spot.title}
                        </h3>
                        <p className="text-xs text-ivory-200/75 leading-relaxed">
                          {spot.subtitle}
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-champagne-300 group-hover:text-champagne-200 transition-colors pt-2.5 border-t border-champagne-400/20">
                        <span>Xem thực đơn {spot.category.toLowerCase()}</span>
                        <ArrowRightIcon
                          size={13}
                          className="transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Tasting Menu Folio (La Carte du Soir) */}
        <ScrollReveal variant="unfold" delayMs={80}>
          <div
            id="asa-dining-menu-folio"
            className="relative rounded-md border border-champagne-400/35 bg-[#0B1D16] p-2 sm:p-4 shadow-elevated"
          >
            <div className="rounded-sm border border-champagne-400/20 px-4 py-6 sm:px-9 sm:py-10 lg:px-14 lg:py-12">
              {/* Menu Folio Header + Swipeable Category Navigation */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 pb-5 sm:pb-6 border-b border-champagne-400/25">
                <div className="space-y-1">
                  <div className="font-poetic italic text-base sm:text-xl text-champagne-300">
                    La Carte du Soir · ASA Grand Kitchen
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-medium text-ivory-50 tracking-tight">
                    Thực đơn Tuyển chọn Hôm nay
                  </h3>
                </div>

                <div
                  className="flex flex-nowrap sm:flex-wrap items-center gap-x-5 sm:gap-x-6 gap-y-2 overflow-x-auto no-scrollbar -mx-1 px-1 sm:mx-0 sm:px-0"
                  role="tablist"
                  aria-label="Phân loại thực đơn nhà hàng"
                >
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedCategory(cat)}
                        className={`relative min-h-[44px] sm:min-h-0 flex items-center pb-1.5 sm:pb-2 text-xs sm:text-[13px] font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'text-champagne-200'
                            : 'text-ivory-200/70 hover:text-ivory-50'
                        }`}
                      >
                        {cat}
                        <span
                          className={`absolute inset-x-0 bottom-0 h-[2px] bg-champagne-300 transition-transform duration-200 origin-left ${
                            active ? 'scale-x-100' : 'scale-x-0'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Menu Ledger Content */}
              <div className="mt-6 sm:mt-8">
                {isLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14 gap-y-6">
                    {[1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className="py-4 border-b border-champagne-400/15 space-y-2.5 animate-pulse"
                      >
                        <div className="h-3 w-24 rounded-sm bg-forest-800" />
                        <div className="h-5 w-3/4 rounded-sm bg-forest-800" />
                        <div className="h-3.5 w-full rounded-sm bg-forest-900" />
                      </div>
                    ))}
                  </div>
                ) : isError ? (
                  <div className="py-10 sm:py-12 text-center space-y-3">
                    <p className="font-display text-xl font-medium text-ivory-50">
                      Không thể tải thực đơn trực tiếp từ nhà hàng POS
                    </p>
                    <p className="text-xs sm:text-sm text-ivory-200/75 max-w-md mx-auto">
                      Dịch vụ ẩm thực đang tạm gián đoạn kết nối. Quý khách vui lòng thử lại hoặc liên hệ trực tiếp lễ tân ASA Grand.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void refetch();
                      }}
                      className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.14em] transition-colors shadow-gold-glow"
                    >
                      <RefreshIcon size={14} />
                      Thử tải lại thực đơn
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14">
                    {filteredItems.map((dish, idx) => (
                      <article
                        key={dish.id}
                        className="group py-4 sm:py-5 border-b border-champagne-400/15 hover:border-champagne-400/45 transition-colors duration-200"
                      >
                        <div className="flex items-center gap-2 text-[11px] text-champagne-300/90 mb-1.5 tabular-nums">
                          <span className="font-mono text-champagne-400">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-champagne-400/45">
                            ◆
                          </span>
                          <span>{dish.category}</span>
                          <span aria-hidden="true" className="text-champagne-400/45">
                            ◆
                          </span>
                          <span className="font-mono text-ivory-200/55">{dish.code}</span>
                        </div>

                        <div className="flex items-baseline gap-2.5 sm:gap-3">
                          <h4 className="font-display text-base sm:text-[19px] font-medium text-ivory-50 group-hover:text-champagne-200 transition-colors leading-snug">
                            {dish.name}
                          </h4>

                          <span
                            aria-hidden="true"
                            className="flex-1 min-w-[16px] sm:min-w-[24px] border-b border-dotted border-champagne-400/35 translate-y-[-3px]"
                          />

                          <span className="font-mono text-sm sm:text-[15px] font-semibold text-champagne-300 tabular-nums shrink-0">
                            {formatVndCompact(dish.price)}
                          </span>
                        </div>

                        {dish.description && (
                          <p className="mt-2 text-xs sm:text-[13px] text-ivory-200/70 leading-relaxed max-w-prose">
                            {dish.description}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Quiet Menu Footnote */}
              <div className="mt-6 sm:mt-8 pt-5 border-t border-champagne-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ivory-200/65 tabular-nums">
                <span>
                  Hiển thị {filteredItems.length} món · Giá đã bao gồm phí phục vụ chuẩn khu nghỉ dưỡng
                </span>
                <span className="font-poetic italic text-sm sm:text-base text-champagne-300">
                  Đặt bàn riêng hoặc gọi món về phòng qua lễ tân · Nhánh 108
                </span>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
};
