import React, { useMemo, useState } from 'react';
import { usePublicPosMenuQuery } from '../api/guestQueries';
import { formatVndCompact } from '../../../utils/format';
import { ScrollReveal } from '../../../components/ScrollReveal';
import {
  BotanicalLineArtFrame,
  ForestBirdsOverlay,
  ForestChapterDivider,
  ForestMistOverlay,
  ForestSunbeamsOverlay,
} from '../../../components/ForestAtmosphere';
import { RefreshIcon, SparklesIcon, UtensilsIcon } from '../../../components/Icons';

export const GuestDiningSection: React.FC = () => {
  const { data, isLoading, isError, refetch } = usePublicPosMenuQuery();
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');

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

  return (
    <div className="relative py-20 sm:py-24 bg-forest-950 text-white overflow-hidden">
      <div className="sanctuary-grain absolute inset-0 opacity-30 pointer-events-none" />
      <ForestSunbeamsOverlay />
      <BotanicalLineArtFrame variant="dark" />
      <ForestBirdsOverlay theme="gold" density="ambient" />
      <ForestMistOverlay tone="dark" />

      <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal variant="unfold">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="space-y-3 max-w-2xl">
              <ForestChapterDivider roman="III" label="ASA Forest Dining & Sky Lounge" light />
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-tight">
                Tinh hoa ẩm thực{' '}
                <span className="font-poetic italic font-semibold text-champagne-300">
                  giữa rừng đêm lấp lánh
                </span>
              </h2>
              <p className="text-sm sm:text-base text-ivory-200/85 leading-relaxed">
                Thực đơn đồng bộ trực tiếp từ bếp nhà hàng ASA POS — thưởng thức bên ánh nến dưới tán rừng hoặc đặt Room Service 24/7 và gộp thẳng vào hóa đơn phòng.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                  isError
                    ? 'bg-rose-500/15 border-rose-400/30 text-rose-200'
                    : isLive
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                    : 'bg-champagne-500/15 border-champagne-400/30 text-champagne-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isError
                      ? 'bg-rose-400'
                      : isLive
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-champagne-400'
                  }`}
                />
                {isError
                  ? 'Hệ thống thực đơn đang bảo trì'
                  : isLive
                  ? 'Thực đơn đồng bộ trực tiếp POS'
                  : 'Thực đơn mẫu đặc trưng'}
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* Category Filter Pills */}
        <ScrollReveal variant="fade-up" delayMs={80}>
          <div className="flex flex-wrap items-center gap-2 mb-8">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all duration-300 border ${
                    active
                      ? 'bg-champagne-500 text-forest-950 border-champagne-400 shadow-gold-glow'
                      : 'bg-forest-900/75 text-ivory-200 border-white/10 hover:bg-forest-800 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {/* Editorial Gilded Velvet Menu Folio (no heavy backdrop-blur-xl) */}
        <ScrollReveal variant="unfold" delayMs={120}>
          <div className="rounded-3xl border border-champagne-400/30 bg-forest-900/90 ring-1 ring-inset ring-champagne-400/15 p-6 sm:p-8 lg:p-10 shadow-elevated">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-champagne-400/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-champagne-500/15 border border-champagne-400/30 text-champagne-300 flex items-center justify-center">
                  <UtensilsIcon size={18} />
                </div>
                <div>
                  <div className="font-display text-lg font-bold text-white">
                    Thực đơn Tuyển chọn Hôm nay
                  </div>
                  <div className="text-xs text-slate-300/80">
                    Hỗ trợ đặt bàn giữa rừng hoặc gọi món về biệt thự (Charge-to-Room)
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-champagne-300">
                <SparklesIcon size={13} />
                {filteredItems.length} món tinh tuyển
              </span>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-2xl bg-white/[0.04] border border-white/10 animate-pulse"
                  />
                ))}
              </div>
            ) : isError ? (
              <div className="rounded-2xl border border-rose-400/25 bg-forest-950/60 p-10 text-center space-y-3">
                <p className="text-base font-bold text-white">
                  Không thể tải thực đơn trực tiếp từ nhà hàng POS
                </p>
                <p className="text-xs text-slate-300/80 max-w-md mx-auto">
                  Dịch vụ ẩm thực đang tạm gián đoạn kết nối. Quý khách vui lòng thử lại sau ít phút hoặc liên hệ trực tiếp quầy lễ tân.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void refetch();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-champagne-500 hover:bg-champagne-400 text-forest-950 text-xs font-bold transition"
                >
                  <RefreshIcon size={14} />
                  Thử tải lại thực đơn
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
                {filteredItems.map((dish) => (
                  <div
                    key={dish.id}
                    className="group p-4 rounded-2xl bg-forest-950/50 hover:bg-forest-800/60 border border-white/[0.07] hover:border-champagne-400/40 transition-colors duration-300"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-champagne-500/15 text-champagne-300 border border-champagne-400/20">
                            {dish.code}
                          </span>
                          <span className="text-[11px] text-slate-300/80 font-medium">
                            {dish.category}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-white group-hover:text-champagne-200 transition-colors">
                          {dish.name}
                        </h3>
                      </div>

                      <div className="hidden sm:block flex-1 max-w-[80px] border-b border-dotted border-champagne-400/35 mx-1" />

                      <span className="font-mono text-base font-extrabold text-champagne-300 tabular-nums shrink-0">
                        {formatVndCompact(dish.price)}
                      </span>
                    </div>

                    {dish.description && (
                      <p className="mt-2 text-xs text-slate-300/75 leading-relaxed">
                        {dish.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
};
