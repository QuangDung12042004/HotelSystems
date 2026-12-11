import React from 'react';

export const ForestSunbeamsOverlay: React.FC = () => null;
export const BotanicalLineArtFrame: React.FC<{ variant?: 'dark' | 'light' }> = () => null;
export const ForestBirdsOverlay: React.FC<{
  theme?: 'light' | 'gold' | 'emerald';
  density?: 'hero' | 'ambient';
}> = () => null;

export const ForestMistOverlay: React.FC<{ tone?: 'dark' | 'light' }> = ({
  tone = 'dark',
}) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 bottom-0 h-24 select-none"
    style={{
      background:
        tone === 'dark'
          ? 'linear-gradient(to top, rgba(6,17,12,0.85) 0%, rgba(6,17,12,0) 100%)'
          : 'linear-gradient(to top, rgba(242,236,224,0.7) 0%, rgba(242,236,224,0) 100%)',
    }}
  />
);

/* Huy hiệu quý tộc ASA Grand — biểu trưng hình thoi kép kết hợp cành lá rừng nguyên sinh mảnh tinh xảo */
export const RoyalSanctuaryCrest: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const dims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-11 h-11';
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${dims} shrink-0 ${className}`}
    >
      {/* Outer rotated diamond */}
      <path
        d="M32 3L61 32L32 61L3 32L32 3Z"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeOpacity="0.85"
      />
      {/* Inner rotated diamond */}
      <path
        d="M32 9L55 32L32 55L9 32L32 9Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.45"
      />
      {/* Botanical Crown Leaf Above */}
      <path
        d="M32 16C34.2 19.5 34.2 22.5 32 25C29.8 22.5 29.8 19.5 32 16Z"
        fill="currentColor"
        fillOpacity="0.85"
      />
      <path
        d="M24 22C27 21.8 29.2 23 30.5 25C27.5 25.5 25.2 24.4 24 22Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      <path
        d="M40 22C37 21.8 34.8 23 33.5 25C36.5 25.5 38.8 24.4 40 22Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      {/* Engraved Serif Monogram A */}
      <path
        d="M32 27.5L24.5 44.5M32 27.5L39.5 44.5M27.3 38.5H36.7M22.5 44.5H27M37 44.5H41.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/* Đường phân cách thanh mảnh mang cảm hứng trang trí quý tộc */
export const RoyalOrnamentRule: React.FC<{
  light?: boolean;
  align?: 'left' | 'center';
  className?: string;
}> = ({ light = false, align = 'center', className = '' }) => (
  <div
    aria-hidden="true"
    className={`flex items-center gap-3 ${align === 'center' ? 'justify-center' : 'justify-start'} ${className}`}
  >
    <span
      className={`h-px w-12 sm:w-20 bg-gradient-to-r from-transparent ${
        light ? 'to-champagne-300/75' : 'to-champagne-600/65'
      }`}
    />
    <span
      className={`w-2 h-2 rotate-45 border ${
        light
          ? 'border-champagne-300 bg-champagne-300/20'
          : 'border-champagne-600 bg-champagne-500/20'
      }`}
    />
    <span
      className={`h-px w-12 sm:w-20 bg-gradient-to-l from-transparent ${
        light ? 'to-champagne-300/75' : 'to-champagne-600/65'
      }`}
    />
  </div>
);

/* Nhãn chương chữ số La Mã — tông vàng sâm panh quý tộc */
export const ForestChapterDivider: React.FC<{
  roman: string;
  label: string;
  light?: boolean;
  centered?: boolean;
}> = ({ roman, label, light = false, centered = false }) => (
  <div
    className={`inline-flex flex-wrap items-center gap-3 ${
      centered ? 'justify-center' : ''
    }`}
  >
    {centered && (
      <span
        aria-hidden="true"
        className={`w-8 h-px ${light ? 'bg-champagne-300/55' : 'bg-champagne-600/50'}`}
      />
    )}
    <span
      className={`font-display text-xs font-semibold uppercase tracking-[0.24em] ${
        light ? 'text-champagne-300' : 'text-champagne-700'
      }`}
    >
      Chương {roman}
    </span>
    <span
      aria-hidden="true"
      className={`w-1.5 h-1.5 rotate-45 ${light ? 'bg-champagne-300' : 'bg-champagne-600'}`}
    />
    <span
      className={`text-[11px] font-medium uppercase tracking-[0.2em] ${
        light ? 'text-ivory-200/80' : 'text-forest-900/70'
      }`}
    >
      {label}
    </span>
    <span
      aria-hidden="true"
      className={`w-8 h-px ${light ? 'bg-champagne-300/55' : 'bg-champagne-600/50'}`}
    />
  </div>
);
