import React from 'react';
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
      title: 'Hồ bơi vô cực tầng thượng',
      desc: 'Tầm nhìn 360° ôm trọn vịnh biển, mở cửa từ 06:00 đến 22:00 cùng quầy Sky Lounge phục vụ cocktail thủ công.',
    },
    {
      icon: <CoffeeIcon size={20} />,
      title: 'Ẩm thực Fine Dining & Buffet',
      desc: 'Bữa sáng tiêu chuẩn quốc tế miễn phí mỗi ngày, nguyên liệu hải sản địa phương tươi mới theo mùa.',
    },
    {
      icon: <SparklesIcon size={20} />,
      title: 'ASA Wellness Spa & Sauna',
      desc: 'Liệu trình thảo mộc truyền thống, phòng xông hơi đá muối Himalaya và không gian thiền tĩnh lặng.',
    },
    {
      icon: <ClockIcon size={20} />,
      title: 'Concierge & Đưa đón 24/7',
      desc: 'Đội ngũ lễ tân chuyên nghiệp hỗ trợ nhận phòng nhanh, xe đưa đón sân bay riêng và thiết kế lịch trình du lịch.',
    },
  ];

  const reviews = [
    {
      name: 'Nguyễn Minh Quân',
      stay: 'President VIP Suite · 3 đêm',
      quote:
        'Không gian phòng cực kỳ sang trọng, ban công hướng biển đón bình minh tuyệt đẹp. Quy trình đặt phòng online và nhận phòng tại quầy chưa tới 2 phút.',
    },
    {
      name: 'Trần Thảo Vy',
      stay: 'Deluxe Ocean View · 2 đêm',
      quote:
        'Mình ấn tượng nhất với hồ bơi vô cực lúc hoàng hôn và thái độ tận tâm của các bạn lễ tân. Bữa sáng buffet rất đa dạng và tinh tế.',
    },
    {
      name: 'Lê Hoàng Nam',
      stay: 'Deluxe Ocean View · 4 đêm',
      quote:
        'Đi công tác kết hợp nghỉ dưỡng cùng gia đình, Wi-Fi rất ổn định, phòng cách âm tốt và luôn được dọn sạch tinh tươm mỗi chiều.',
    },
  ];

  return (
    <>
      {/* Signature Amenities Editorial Showcase */}
      <section id="amenities" className="scroll-mt-24 py-16 sm:py-20 bg-white border-y border-ivory-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Image Frame */}
            <div className="lg:col-span-6 relative">
              <div className="rounded-3xl overflow-hidden shadow-elevated border border-ivory-200 aspect-[16/11] bg-obsidian-900">
                <img
                  src="/images/amenities-pool.jpg"
                  alt="Hồ bơi vô cực và nhà hàng hoàng hôn tại ASA Grand"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Floating Editorial Stat Card */}
              <div className="hidden sm:flex items-center gap-4 absolute -bottom-6 right-6 bg-obsidian-950 text-white px-5 py-4 rounded-2xl shadow-elevated border border-white/10">
                <div>
                  <div className="font-display text-2xl font-bold text-champagne-400">4.9 / 5</div>
                  <div className="text-[11px] text-slate-300">Đánh giá từ 1.200+ du khách</div>
                </div>
                <div className="h-9 w-px bg-white/15" />
                <div>
                  <div className="font-display text-2xl font-bold text-white">24/7</div>
                  <div className="text-[11px] text-slate-300">Lễ tân & Quản gia riêng</div>
                </div>
              </div>
            </div>

            {/* Right Amenities Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-champagne-600">
                  <SparklesIcon size={14} />
                  Đặc quyền lưu trú
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-obsidian-900 leading-tight">
                  Tiện ích 5 sao chăm chút từng khoảnh khắc
                </h2>
                <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
                  Mỗi kỳ nghỉ tại ASA Grand đều được thiết kế trọn vẹn từ ẩm thực, thư giãn đến dịch vụ cá nhân hóa.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {highlights.map((item) => (
                  <div
                    key={item.title}
                    className="p-4 rounded-2xl bg-ivory-50 border border-ivory-200 hover:border-champagne-400/60 transition"
                  >
                    <div className="w-10 h-10 rounded-xl bg-obsidian-900 text-champagne-400 flex items-center justify-center mb-3">
                      {item.icon}
                    </div>
                    <h3 className="text-sm font-bold text-obsidian-900 mb-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Guest Testimonials */}
      <section id="reviews" className="scroll-mt-24 py-16 sm:py-20 bg-ivory-100">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-champagne-600">
              Cảm nhận từ khách hàng
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-obsidian-900">
              Những kỳ nghỉ để lại dấu ấn
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((item) => (
              <blockquote
                key={item.name}
                className="rounded-2xl bg-white border border-ivory-200 shadow-soft p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-champagne-500 mb-4">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <StarIcon key={s} size={14} fill="currentColor" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    “{item.quote}”
                  </p>
                </div>
                <footer className="mt-6 pt-4 border-t border-ivory-100">
                  <div className="text-sm font-bold text-obsidian-900">{item.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{item.stay}</div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Footer */}
      <footer id="contact" className="bg-obsidian-950 text-slate-300 border-t border-white/10">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            {/* Brand Column */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-champagne-400 to-champagne-600 text-obsidian-950 flex items-center justify-center shadow-gold-glow">
                  <HotelIcon size={20} strokeWidth={2} />
                </div>
                <div>
                  <div className="font-display text-xl text-white font-bold leading-none">
                    ASA GRAND
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.22em] text-champagne-400 font-semibold mt-1">
                    Resort & Suites
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Khu nghỉ dưỡng ven biển 5 sao với dịch vụ đặt phòng trực tuyến kết nối thời gian thực cùng hệ thống vận hành khách sạn ASA PMS.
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
                  <span>88 Đại lộ Võ Nguyên Giáp, Quận Sơn Trà, Đà Nẵng</span>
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
                Giờ nhận & trả phòng
              </h4>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>Nhận phòng (Check-in): Từ 14:00</li>
                <li>Trả phòng (Check-out): Trước 12:00</li>
                <li>Hỗ trợ nhận phòng sớm & giữ hành lý miễn phí</li>
                <li>Thanh toán linh hoạt khi nhận phòng</li>
              </ul>
            </div>

            {/* Staff Portal CTA */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-champagne-400">
                Dành cho nhân viên khách sạn
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Quản lý sơ đồ phòng, Check-in/Check-out, dọn phòng và tạo hạng phòng trên nền tảng ASA PMS.
              </p>
              <button
                type="button"
                onClick={onOpenStaffPortal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-champagne-500 hover:text-obsidian-950 text-white text-xs font-semibold border border-white/15 transition"
              >
                <ShieldIcon size={15} />
                Truy cập Cổng quản trị PMS
              </button>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} ASA Grand Hotel & Resort. All rights reserved.</span>
            <span className="font-mono text-[11px]">Powered by ASA_PMS · .NET 8 + React</span>
          </div>
        </div>
      </footer>
    </>
  );
};
