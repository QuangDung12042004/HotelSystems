import React from 'react';
import { useAppDispatch } from '../../../store';
import { openConciergeModal } from '../../../store/guestSlice';
import { ScrollReveal } from '../../../components/ScrollReveal';
import { StoryPage } from '../../../components/StoryPageStage';
import { ForestMistVeil } from '../../../components/ParallaxFrame';
import {
  ForestChapterDivider,
  RoyalOrnamentRule,
  RoyalSanctuaryCrest,
} from '../../../components/ForestAtmosphere';
import {
  ArrowRightIcon,
  GlobeIcon,
  LeafIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldIcon,
  StarIcon,
} from '../../../components/Icons';
import { DayNightCompareSlider } from './DayNightCompareSlider';
import { SanctuaryRitualTimeline } from './SanctuaryRitualTimeline';
import { SanctuaryArrivalSection } from './SanctuaryArrivalSection';

interface GuestFooterProps {
  onOpenStaffPortal: () => void;
}

export const GuestExperienceSections: React.FC<GuestFooterProps> = ({
  onOpenStaffPortal,
}) => {
  const dispatch = useAppDispatch();
  const highlights = [
    {
      index: 'I',
      hours: '06:00 – 22:00 · Tầng tán lá',
      title: 'Hồ bơi vô cực giữa ngọn cây',
      desc: 'Làn nước ngọc lục bảo lơ lửng giữa tán rừng nguyên sinh, phản chiếu nắng sớm ban mai và ánh lồng đèn khi đêm buông.',
    },
    {
      index: 'II',
      hours: '06:30 – 22:30 · Forest Pavilion',
      title: 'Ẩm thực Rừng Đêm & Bữa sáng Tinh tuyển',
      desc: 'Bữa sáng à-la-carte miễn phí mỗi ngày với nguyên liệu hữu cơ vùng núi, mật ong rừng và hải sản tươi đánh bắt trong ngày.',
    },
    {
      index: 'III',
      hours: '09:00 – 21:00 · Suối đá tự nhiên',
      title: 'ASA Herbal Spa & Khoáng Onsen',
      desc: 'Liệu trình thảo mộc rừng sâu, phòng xông hơi đá muối Himalaya và không gian thiền tĩnh tại bên tiếng suối ngàn.',
    },
    {
      index: 'IV',
      hours: 'Phục vụ 24/7 · Riêng tư tuyệt đối',
      title: 'Quản gia riêng & Xe sang đưa đón',
      desc: 'Đội ngũ quản gia riêng hỗ trợ nhận phòng tại phòng, xe limousine đưa đón sân bay và thiết kế hành trình dạo rừng riêng.',
    },
  ];

  const reviews = [
    {
      index: 'I',
      name: 'Nguyễn Minh Quân',
      role: 'Kiến trúc sư · TP. Hồ Chí Minh',
      stay: 'Sovereign Sky Penthouse · Tầng 5 · 3 đêm',
      quote:
        'Cảm giác như lạc vào chốn bồng lai giữa rừng thông cổ thụ. Buổi sáng sương giăng qua vách kính phòng ngủ cực kỳ choáng ngợp và giữ được sự tĩnh lặng tuyệt đối.',
    },
    {
      index: 'II',
      name: 'Trần Thảo Vy',
      role: 'Giám đốc Sáng tạo · Hà Nội',
      stay: 'Canopy Infinity Pool Villa · Tầng 3 · 2 đêm',
      quote:
        'Hồ bơi vô cực treo giữa tán cây và bữa tối rừng đêm dưới ánh nến là trải nghiệm thượng lưu hiếm có. Đội ngũ quản gia chăm chút tinh tế đến từng tách trà ấm.',
    },
    {
      index: 'III',
      name: 'Lê Hoàng Nam',
      role: 'Nhà sưu tầm Nghệ thuật · Đà Nẵng',
      stay: 'Primeval Stream Sanctuary · Tầng 1 · 4 đêm',
      quote:
        'Một không gian hiếm hoi tôn trọng trọn vẹn vẻ đẹp của đại ngàn: hương gỗ tếch dịu nhẹ, tiếng suối chảy ngay dưới hiên và dịch vụ ẩm thực tại phòng chuẩn mực.',
    },
  ];

  return (
    <>
      {/* Chương IV: Hồ Bơi Tầng Tán Lá & Tiện Ích 5★ */}
      <StoryPage id="amenities" zIndex={40} bgClass="bg-[#FAF6EE] text-forest-950">
        <div className="relative py-16 sm:py-24 lg:py-32">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-start">
              {/* Left Interactive Day / Night Visual Showcase */}
              <ScrollReveal variant="curtain" className="lg:col-span-7">
                <DayNightCompareSlider
                  dayImage="/images/forest-pool-day.jpg"
                  nightImage="/images/forest-pool.jpg"
                  dayAlt="Hồ bơi vô cực giữa rừng thông ASA Grand trong ánh nắng bình minh"
                  nightAlt="Hồ bơi vô cực giữa rừng thông ASA Grand lung linh ánh lồng đèn về đêm"
                />
              </ScrollReveal>

              {/* Right Editorial Amenities Narrative & Roman-Numbered List */}
              <div className="lg:col-span-5 space-y-6 sm:space-y-7">
                <ScrollReveal variant="unfold">
                  <div className="space-y-3.5 sm:space-y-4">
                    <ForestChapterDivider roman="IV" label="Đặc quyền khu rừng nghỉ dưỡng" />
                    <h2
                      className="font-display text-[28px] sm:text-4xl lg:text-[42px] font-medium text-forest-950 leading-[1.14] sm:leading-[1.12] tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      Tiện ích 5 sao{' '}
                      <span className="font-poetic italic font-medium text-champagne-700">
                        chăm chút từng nhịp thở
                      </span>
                    </h2>
                    <p className="font-poetic italic text-base sm:text-xl text-forest-900/75 leading-relaxed">
                      “Từ bình minh sương giăng đến đêm rừng ánh đèn — kiến trúc hòa trọn vào nhịp thở thiên nhiên.”
                    </p>
                  </div>
                </ScrollReveal>

                <div className="divide-y divide-champagne-500/30 border-y border-champagne-500/35">
                  {highlights.map((item, idx) => (
                    <ScrollReveal
                      key={item.title}
                      variant="unfold"
                      delayMs={idx * 65}
                    >
                      <div className="group py-4 sm:py-5 flex items-start gap-3.5 sm:gap-4 transition-colors">
                        <span className="font-poetic italic text-xl sm:text-2xl font-medium text-champagne-700 leading-none pt-0.5 shrink-0 w-7 text-center">
                          {item.index}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] font-medium text-champagne-700 tabular-nums">
                            {item.hours}
                          </div>
                          <h3 className="font-display text-base sm:text-lg font-medium text-forest-950 group-hover:text-forest-700 transition-colors">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-[13.5px] text-forest-900/75 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </ScrollReveal>
                  ))}
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => dispatch(openConciergeModal('spa'))}
                    className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-sm bg-[#091A13] hover:bg-forest-800 text-champagne-200 border border-champagne-400/45 text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap transition-colors shadow-soft"
                  >
                    <LeafIcon size={14} className="text-champagne-300" />
                    <span>Đặt lịch Thảo mộc Spa &amp; Onsen</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ForestMistVeil tone="light-to-dark" />

        {/* Nhật ký 24 Giờ Giữa Đại Ngàn */}
        <SanctuaryRitualTimeline />

        <ForestMistVeil tone="dark-to-light" />
      </StoryPage>

      {/* Chương V: Sổ Lưu Niệm & Chân Trang Biệt Phủ Rừng Xanh */}
      <StoryPage id="reviews" zIndex={50} bgClass="bg-[#EAE2D2] text-forest-950">
        <div className="relative py-16 sm:py-24 lg:py-32 bg-[#EAE2D2] border-t border-champagne-500/30">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal variant="unfold">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 mb-10 sm:mb-14">
                <div className="space-y-3.5 sm:space-y-4 max-w-2xl">
                  <ForestChapterDivider roman="V" label="Sổ lưu niệm thượng lưu" />
                  <h2
                    className="font-display text-[28px] sm:text-4xl lg:text-[46px] font-medium text-forest-950 leading-[1.14] sm:leading-[1.12] tracking-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    Những kỳ nghỉ{' '}
                    <span className="font-poetic italic font-medium text-champagne-700">
                      để lại hồi ức xanh
                    </span>
                  </h2>
                </div>
                <div className="flex flex-col lg:items-end gap-2">
                  <RoyalOrnamentRule className="w-28 sm:w-32" />
                  <p className="text-xs sm:text-sm text-forest-900/75 max-w-sm leading-relaxed lg:text-right">
                    Ghi chép từ những vị khách đã chọn ASA Grand làm chốn an trú giữa đại ngàn Sơn Trà.
                  </p>
                </div>
              </div>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 lg:gap-7">
              {reviews.map((item, idx) => (
                <ScrollReveal
                  key={item.name}
                  variant="unfold"
                  delayMs={idx * 80}
                  className="h-full"
                >
                  <blockquote className="h-full rounded-md bg-[#FAF6EE] border border-champagne-500/35 shadow-soft p-6 sm:p-7 lg:p-8 flex flex-col justify-between transition-all duration-300 hover:shadow-elevated hover:border-champagne-500/70">
                    <div>
                      <div className="flex items-center justify-between pb-3.5 sm:pb-4 border-b border-champagne-500/30">
                        <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-champagne-700">
                          Hồi ức {item.index}
                        </span>
                        <div
                          className="flex items-center gap-0.5 text-champagne-600"
                          aria-label="Đánh giá 5 trên 5 sao"
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <StarIcon key={s} size={12} fill="currentColor" />
                          ))}
                        </div>
                      </div>

                      <div
                        aria-hidden="true"
                        className="font-poetic text-4xl sm:text-5xl leading-none text-champagne-600/45 mt-4 sm:mt-5 -mb-2 select-none"
                      >
                        “
                      </div>
                      <p className="font-poetic italic text-base sm:text-lg lg:text-[19px] text-forest-950 leading-relaxed">
                        {item.quote}
                      </p>
                    </div>

                    <footer className="mt-6 sm:mt-7 pt-4 sm:pt-5 border-t border-champagne-500/30">
                      <div className="font-display text-base font-medium text-forest-950">
                        {item.name}
                      </div>
                      <div className="text-xs text-forest-900/65 mt-0.5">{item.role}</div>
                      <div className="text-[11px] font-semibold text-champagne-700 mt-2">
                        {item.stay}
                      </div>
                    </footer>
                  </blockquote>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>

        {/* Hành trình đến Sơn Trà & Khí hậu rừng núi */}
        <SanctuaryArrivalSection />

        {/* Royal Emerald & Gold Footer */}
        <footer
          id="contact"
          className="relative bg-[#06110C] text-ivory-200/80 border-t border-champagne-400/25 pb-20 md:pb-0"
        >
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-10 sm:pb-12 pb-safe">
            {/* Upper Crest Wordmark & Primary Action */}
            <div className="pb-10 sm:pb-12 mb-10 sm:mb-12 border-b border-champagne-400/20 flex flex-col lg:flex-row lg:items-end justify-between gap-6 sm:gap-8">
              <div className="space-y-4 max-w-xl">
                <div className="inline-flex items-center gap-3.5 sm:gap-4">
                  <RoyalSanctuaryCrest size="md" className="sm:hidden text-champagne-300" />
                  <RoyalSanctuaryCrest size="lg" className="hidden sm:inline-flex text-champagne-300" />
                  <div>
                    <div className="font-display text-2xl sm:text-3xl text-ivory-50 font-medium tracking-[0.18em] sm:tracking-[0.2em] leading-none">
                      ASA GRAND
                    </div>
                    <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] sm:tracking-[0.26em] text-champagne-300 mt-1.5">
                      Forest Sanctuary · Sơn Trà
                    </div>
                  </div>
                </div>
                <p className="font-poetic italic text-base sm:text-xl text-champagne-200/90 leading-relaxed">
                  “Giữa đại ngàn nguyên sinh, mỗi khoảnh khắc lưu trú là một nghi lễ của sự tĩnh tại và tinh tế.”
                </p>
              </div>

              <a
                href="#rooms"
                className="w-full sm:w-auto min-h-[48px] self-start lg:self-end inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-xs font-bold uppercase tracking-[0.16em] transition-colors shadow-gold-glow"
              >
                <span>Đặt không gian nghỉ dưỡng</span>
                <ArrowRightIcon size={14} />
              </a>
            </div>

            {/* 4-Column Responsive Information Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
              {/* Contact Info */}
              <div className="space-y-3.5 sm:space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-champagne-300">
                  Văn phòng Quản gia
                </h4>
                <ul className="space-y-3 text-xs text-ivory-200/75 leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <MapPinIcon size={14} className="text-champagne-400 shrink-0 mt-0.5" />
                    <span>88 Cung đường Thông Xanh, Thung lũng Sơn Trà, Đà Nẵng</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <PhoneIcon size={14} className="text-champagne-400 shrink-0" />
                    <span className="font-mono tabular-nums">
                      1900 8868 · (+84) 236 388 9999
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <GlobeIcon size={14} className="text-champagne-400 shrink-0" />
                    <span>concierge@asagrandhotel.vn</span>
                  </li>
                </ul>
              </div>

              {/* Stay Etiquette */}
              <div className="space-y-3.5 sm:space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-champagne-300">
                  Nghi thức Lưu trú
                </h4>
                <ul className="space-y-2.5 text-xs text-ivory-200/75">
                  <li className="flex justify-between gap-2">
                    <span>Nhận phòng</span>
                    <span className="font-mono text-ivory-50 tabular-nums">Từ 14:00</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>Trả phòng</span>
                    <span className="font-mono text-ivory-50 tabular-nums">Trước 12:00</span>
                  </li>
                  <li className="pt-1 text-ivory-200/60 leading-relaxed">
                    Miễn phí bữa sáng tinh tuyển, đón tiễn sân bay theo hạng phòng và giữ hành lý riêng tư.
                  </li>
                </ul>
              </div>

              {/* Navigation Mirror */}
              <div className="space-y-3.5 sm:space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-champagne-300">
                  Khám phá khu nghỉ dưỡng
                </h4>
                <ul className="space-y-1 text-xs text-ivory-200/75">
                  <li>
                    <a
                      href="#top"
                      className="inline-flex items-center min-h-[36px] hover:text-champagne-300 transition-colors"
                    >
                      Cổng Rừng Nguyên Sinh
                    </a>
                  </li>
                  <li>
                    <a
                      href="#rooms"
                      className="inline-flex items-center min-h-[36px] hover:text-champagne-300 transition-colors"
                    >
                      5 Tầng Nghỉ Dưỡng
                    </a>
                  </li>
                  <li>
                    <a
                      href="#dining"
                      className="inline-flex items-center min-h-[36px] hover:text-champagne-300 transition-colors"
                    >
                      Ẩm Thực Rừng Đêm
                    </a>
                  </li>
                  <li>
                    <a
                      href="#amenities"
                      className="inline-flex items-center min-h-[36px] hover:text-champagne-300 transition-colors"
                    >
                      Hồ Bơi &amp; Thảo Mộc Spa
                    </a>
                  </li>
                </ul>
              </div>

              {/* Staff Portal Access */}
              <div className="space-y-3.5 sm:space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-champagne-300">
                  Điều hành Nội bộ
                </h4>
                <p className="text-xs text-ivory-200/65 leading-relaxed">
                  Không gian quản trị sơ đồ phòng, lễ tân Check-in/Check-out, nhà hàng và buồng phòng dành riêng cho đội ngũ ASA Grand.
                </p>
                <button
                  type="button"
                  onClick={onOpenStaffPortal}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm border border-champagne-400/40 bg-[#0B2017] hover:bg-forest-800 hover:border-champagne-300 text-champagne-200 text-xs font-semibold uppercase tracking-[0.12em] transition-colors"
                >
                  <ShieldIcon size={14} className="text-champagne-300" />
                  <span>Cổng quản trị PMS</span>
                </button>
              </div>
            </div>

            {/* Legal Bar */}
            <div className="mt-10 sm:mt-14 pt-6 border-t border-champagne-400/20 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-xs text-ivory-200/55 text-center sm:text-left">
              <span>© {new Date().getFullYear()} ASA Grand Forest Sanctuary. Bảo lưu mọi quyền.</span>
              <span className="text-champagne-300">Thung lũng Sơn Trà · Đà Nẵng</span>
            </div>
          </div>
        </footer>
      </StoryPage>
    </>
  );
};
