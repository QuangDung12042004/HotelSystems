import React from 'react';
import { ScrollReveal } from '../../../components/ScrollReveal';
import { StoryPage } from '../../../components/StoryPageStage';
import {
  BotanicalLineArtFrame,
  ForestBirdsOverlay,
  ForestChapterDivider,
  ForestMistOverlay,
} from '../../../components/ForestAtmosphere';
import {
  ClockIcon,
  CoffeeIcon,
  GlobeIcon,
  HotelIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldIcon,
  SparklesIcon,
  StarIcon,
  WavesIcon,
} from '../../../components/Icons';

interface GuestFooterProps {
  onOpenStaffPortal: () => void;
}

export const GuestExperienceSections: React.FC<GuestFooterProps> = ({
  onOpenStaffPortal,
}) => {
  const highlights = [
    {
      icon: <WavesIcon size={20} />,
      title: 'Hồ bơi vô cực giữa ngọn cây',
      desc: 'Làn nước ngọc lục bảo lơ lửng giữa tán rừng nguyên sinh, mở cửa từ 06:00 đến 22:00 cùng quầy Forest Lounge.',
    },
    {
      icon: <CoffeeIcon size={20} />,
      title: 'Ẩm thực Rừng Đêm & Buffet',
      desc: 'Bữa sáng tiêu chuẩn quốc tế miễn phí mỗi ngày với nguyên liệu hữu cơ vùng núi và hải sản tươi theo mùa.',
    },
    {
      icon: <SparklesIcon size={20} />,
      title: 'ASA Herbal Spa & Onsen',
      desc: 'Liệu trình thảo mộc rừng sâu, phòng xông hơi đá muối Himalaya và không gian thiền giữa tiếng suối.',
    },
    {
      icon: <ClockIcon size={20} />,
      title: 'Concierge & Xe sang 24/7',
      desc: 'Đội ngũ quản gia riêng hỗ trợ nhận phòng nhanh, xe đưa đón sân bay và thiết kế hành trình trekking rừng.',
    },
  ];

  const reviews = [
    {
      name: 'Nguyễn Minh Quân',
      stay: 'Forest Sanctuary VIP Villa · 3 đêm',
      quote:
        'Cảm giác như lạc vào chốn bồng lai giữa rừng thông. Buổi sáng sương giăng qua vách kính phòng ngủ cực kỳ choáng ngợp và riêng tư.',
    },
    {
      name: 'Trần Thảo Vy',
      stay: 'Forest Canopy Deluxe · 2 đêm',
      quote:
        'Hồ bơi vô cực treo giữa tán cây và bữa tối dưới ánh đom đóm thật sự là trải nghiệm 5 sao khó quên. Lễ tân hỗ trợ cực kỳ tinh tế.',
    },
    {
      name: 'Lê Hoàng Nam',
      stay: 'Forest Canopy Deluxe · 4 đêm',
      quote:
        'Kỳ nghỉ hoàn hảo để tái tạo năng lượng cùng gia đình: không khí rừng thông trong lành, món ăn ngon và gọi Room Service thanh toán một chạm.',
    },
  ];

  return (
    <>
      {/* Chương IV: Hồ Bơi Tầng Tán Lá & Tiện Ích 5★ */}
      <StoryPage id="amenities" zIndex={40} bgClass="bg-ivory-50 text-obsidian-900">
        <div className="relative py-20 sm:py-24 overflow-hidden">
          <BotanicalLineArtFrame variant="light" />

          <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Image Frame with Gilded Double Hairline */}
              <ScrollReveal variant="curtain" className="lg:col-span-6 relative">
                <div className="p-2 rounded-[28px] border border-champagne-400/40 bg-white shadow-elevated">
                  <div className="group rounded-3xl overflow-hidden aspect-[16/11] bg-forest-950">
                    <img
                      src="/images/forest-pool.jpg"
                      alt="Hồ bơi vô cực giữa tán rừng và nhà hàng hoàng hôn tại ASA Grand"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000"
                    />
                  </div>
                </div>

                {/* Floating Editorial Stat Card */}
                <div className="hidden sm:flex items-center gap-4 absolute -bottom-5 right-6 bg-forest-950 text-white px-5 py-4 rounded-2xl shadow-elevated border border-champagne-400/35">
                  <div>
                    <div className="font-display text-2xl font-bold text-champagne-400">4.9 / 5</div>
                    <div className="text-[11px] text-slate-300">Đánh giá từ 1.200+ du khách</div>
                  </div>
                  <div className="h-9 w-px bg-white/15" />
                  <div>
                    <div className="font-display text-2xl font-bold text-white">24/7</div>
                    <div className="text-[11px] text-slate-300">Quản gia &amp; Lễ tân rừng</div>
                  </div>
                </div>
              </ScrollReveal>

              {/* Right Amenities Copy */}
              <div className="lg:col-span-6 space-y-6">
                <ScrollReveal variant="unfold">
                  <div className="space-y-3">
                    <ForestChapterDivider roman="IV" label="Đặc quyền khu rừng nghỉ dưỡng" />
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-forest-950 leading-tight">
                      Tiện ích 5 sao{' '}
                      <span className="font-poetic italic font-semibold text-champagne-600">
                        chăm chút từng nhịp thở
                      </span>
                    </h2>
                    <p className="font-poetic italic text-lg text-forest-800/80">
                      “Khi kiến trúc tinh hoa hòa làm một với tiếng gió rừng và làn sương mai.”
                    </p>
                  </div>
                </ScrollReveal>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {highlights.map((item, idx) => (
                    <ScrollReveal
                      key={item.title}
                      variant="unfold"
                      delayMs={idx * 75}
                      className="h-full"
                    >
                      <div className="luxury-card-hover h-full p-4 rounded-2xl bg-white border border-ivory-200 hover:border-champagne-400/60">
                        <div className="w-10 h-10 rounded-xl bg-forest-900 text-champagne-400 flex items-center justify-center mb-3 shadow-soft">
                          {item.icon}
                        </div>
                        <h3 className="text-sm font-bold text-forest-950 mb-1">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                      </div>
                    </ScrollReveal>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </StoryPage>

      {/* Chương V: Sổ Lưu Niệm Du Khách & Footer Rừng Đêm */}
      <StoryPage id="reviews" zIndex={50} bgClass="bg-ivory-100 text-obsidian-900">
        <div className="py-20 sm:py-24 bg-ivory-100">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal variant="unfold">
              <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
                <div className="flex justify-center">
                  <ForestChapterDivider roman="V" label="Dấu ấn từ khách thượng lưu" />
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-forest-950">
                  Những kỳ nghỉ{' '}
                  <span className="font-poetic italic font-semibold text-champagne-600">
                    để lại hồi ức xanh
                  </span>
                </h2>
              </div>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.map((item, idx) => (
                <ScrollReveal
                  key={item.name}
                  variant="unfold"
                  delayMs={idx * 90}
                  className="h-full"
                >
                  <blockquote className="luxury-card-hover h-full rounded-2xl bg-white border border-ivory-200 shadow-soft p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 text-champagne-500 mb-4">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <StarIcon key={s} size={14} fill="currentColor" />
                        ))}
                      </div>
                      <p className="font-poetic italic text-lg text-slate-700 leading-relaxed">
                        “{item.quote}”
                      </p>
                    </div>
                    <footer className="mt-6 pt-4 border-t border-ivory-100">
                      <div className="text-sm font-bold text-forest-950">{item.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{item.stay}</div>
                    </footer>
                  </blockquote>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>

        {/* Forest Night Footer */}
        <footer id="contact" className="relative bg-forest-950 text-slate-300 overflow-hidden border-t border-champagne-400/20">
          <div className="sanctuary-grain absolute inset-0 opacity-25 pointer-events-none" />
          <BotanicalLineArtFrame variant="dark" />
          <ForestBirdsOverlay theme="gold" density="ambient" />
          <ForestMistOverlay tone="dark" />

          <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
              {/* Brand Column */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-forest-950 flex items-center justify-center shadow-gold-glow">
                    <HotelIcon size={20} strokeWidth={2} />
                  </div>
                  <div>
                    <div className="font-display text-xl text-white font-bold leading-none">
                      ASA GRAND
                    </div>
                    <div className="text-[10px] uppercase tracking-[0.22em] text-champagne-400 font-semibold mt-1">
                      Forest Sanctuary
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Khu nghỉ dưỡng rừng nguyên sinh 5 sao với dịch vụ đặt phòng trực tuyến kết nối thời gian thực cùng hệ thống vận hành ASA PMS.
                </p>
              </div>

              {/* Contact Info */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-champagne-400">
                  Thông tin liên hệ
                </h4>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <MapPinIcon size={15} className="text-champagne-400 shrink-0 mt-0.5" />
                    <span>88 Cung đường Thông Xanh, Thung lũng Sơn Trà, Đà Nẵng</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <PhoneIcon size={15} className="text-champagne-400 shrink-0" />
                    <span className="font-mono">1900 8868 · (+84) 236 388 9999</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <GlobeIcon size={15} className="text-champagne-400 shrink-0" />
                    <span>concierge@asagrandhotel.vn</span>
                  </li>
                </ul>
              </div>

              {/* Policies */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-champagne-400">
                  Giờ nhận &amp; trả phòng
                </h4>
                <ul className="space-y-2 text-xs text-slate-400">
                  <li>Nhận phòng (Check-in): Từ 14:00</li>
                  <li>Trả phòng (Check-out): Trước 12:00</li>
                  <li>Hỗ trợ nhận phòng sớm &amp; giữ hành lý miễn phí</li>
                  <li>Thanh toán linh hoạt khi nhận phòng</li>
                </ul>
              </div>

              {/* Staff Portal CTA */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-champagne-400">
                  Dành cho nhân viên khách sạn
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Quản lý sơ đồ phòng, Check-in/Check-out, nhà hàng POS, dọn phòng và tạo hạng phòng trên nền tảng ASA PMS.
                </p>
                <button
                  type="button"
                  onClick={onOpenStaffPortal}
                  className="btn-gold-shimmer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-champagne-500 hover:text-forest-950 text-white text-xs font-semibold border border-white/15 transition"
                >
                  <ShieldIcon size={15} />
                  Truy cập Cổng quản trị PMS
                </button>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <span>© {new Date().getFullYear()} ASA Grand Forest Sanctuary. All rights reserved.</span>
              <span className="font-mono text-[11px]">Powered by ASA_PMS · .NET 8 + React</span>
            </div>
          </div>
        </footer>
      </StoryPage>
    </>
  );
};
