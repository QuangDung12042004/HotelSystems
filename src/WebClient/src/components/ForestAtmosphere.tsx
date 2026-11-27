import React from 'react';
import { LeafIcon } from './Icons';

/* 1. Luồng nắng sớm xuyên tán rừng (chỉ dùng gradient + transform, 0 blur filter) */
export const ForestSunbeamsOverlay: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden select-none"
  >
    <div
      className="sunbeam-shaft absolute -top-36 left-[6%] w-[180px] h-[160%]"
      style={{ animationDelay: '0s' }}
    />
    <div
      className="sunbeam-shaft absolute -top-36 left-[36%] w-[150px] h-[155%]"
      style={{ animationDelay: '-4s', animationDuration: '16s' }}
    />
    <div
      className="sunbeam-shaft absolute -top-36 right-[14%] w-[200px] h-[160%]"
      style={{ animationDelay: '-8s', animationDuration: '18s' }}
    />
  </div>
);

/* 2. Họa tiết cành lá nét mảnh nghệ thuật (Botanical Line-Art) thay cho mảng SVG tối dày */
export const BotanicalLineArtFrame: React.FC<{ variant?: 'dark' | 'light' }> = ({
  variant = 'dark',
}) => {
  const strokeColor = variant === 'dark' ? '#E5CFA0' : '#153F2E';
  const opacityClass = variant === 'dark' ? 'opacity-25' : 'opacity-20';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${opacityClass}`}
    >
      {/* Nhánh dương xỉ nét mảnh góc trên trái */}
      <svg
        viewBox="0 0 320 240"
        fill="none"
        className="animate-canopy-left absolute -top-2 -left-2 w-48 sm:w-64 lg:w-80 h-auto"
      >
        <path
          d="M0 0C64 42 130 92 212 162"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M28 18C62 4 98 14 114 34C88 46 52 40 28 18Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M14 48C20 82 42 110 66 118C72 94 50 62 14 48Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M78 52C120 30 166 36 190 60C162 76 116 74 78 52Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M64 78C68 124 94 162 128 174C132 138 106 102 64 78Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M138 96C180 78 224 86 248 112C216 126 172 122 138 96Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
      </svg>

      {/* Nhánh lá nét mảnh góc trên phải */}
      <svg
        viewBox="0 0 320 240"
        fill="none"
        className="animate-canopy-right absolute -top-2 -right-2 w-48 sm:w-64 lg:w-80 h-auto"
      >
        <path
          d="M320 0C256 42 190 92 108 162"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M292 18C258 4 222 14 206 34C232 46 268 40 292 18Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M306 48C300 82 278 110 254 118C248 94 270 62 306 48Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M242 52C200 30 154 36 130 60C158 76 204 74 242 52Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M256 78C252 124 226 162 192 174C188 138 214 102 256 78Z"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
      </svg>
    </div>
  );
};

/* 3. Làn sương mù thung lũng mềm mượt (0 blur filter) */
export const ForestMistOverlay: React.FC<{ tone?: 'dark' | 'light' }> = ({
  tone = 'dark',
}) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 overflow-hidden select-none"
  >
    <div
      className="animate-mist absolute -inset-x-12 bottom-0 h-full"
      style={{
        background:
          tone === 'dark'
            ? 'radial-gradient(ellipse at 50% 100%, rgba(214,232,223,0.18) 0%, rgba(14,44,32,0.12) 48%, rgba(5,18,13,0) 78%)'
            : 'radial-gradient(ellipse at 50% 100%, rgba(246,244,239,0.75) 0%, rgba(214,232,223,0.28) 52%, rgba(246,244,239,0) 80%)',
      }}
    />
  </div>
);

/* 4. Đàn chim bay khoan thai vỗ 2 cánh & cánh bướm vàng thơ mộng */
const ForestBirdSvg: React.FC<{
  className?: string;
  wingDurationSec?: number;
  wingDelaySec?: number;
}> = ({ className = 'w-11 h-5', wingDurationSec = 1.15, wingDelaySec = 0 }) => (
  <svg
    viewBox="0 0 64 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path
      d="M5 18C13 6 24 8 32 17"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="animate-wing-left"
      style={{
        animationDuration: `${wingDurationSec}s`,
        animationDelay: `${wingDelaySec}s`,
      }}
    />
    <path
      d="M32 17C40 8 51 6 59 18"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="animate-wing-right"
      style={{
        animationDuration: `${wingDurationSec}s`,
        animationDelay: `${wingDelaySec}s`,
      }}
    />
    <circle cx="32" cy="17.5" r="1.5" fill="currentColor" opacity="0.9" />
  </svg>
);

const GoldenButterflySvg: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path
      d="M12 11C9.5 6 4 4.5 3.5 8.5C3.1 11.5 6.8 13.5 11.2 13C7.5 14.5 5 18 7.5 20C9.8 21.8 11.5 17.8 12 15C12.5 17.8 14.2 21.8 16.5 20C19 18 16.5 14.5 12.8 13C17.2 13.5 20.9 11.5 20.5 8.5C20 4.5 14.5 6 12 11Z"
      className="animate-butterfly-wing"
    />
  </svg>
);

export const ForestBirdsOverlay: React.FC<{
  theme?: 'light' | 'gold' | 'emerald';
  density?: 'hero' | 'ambient';
}> = ({ theme = 'light', density = 'hero' }) => {
  const colorClass =
    theme === 'gold'
      ? 'text-champagne-300/80'
      : theme === 'emerald'
      ? 'text-forest-600/40'
      : 'text-ivory-100/85';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${colorClass}`}
    >
      <div className="absolute top-[16%] left-[18%] animate-bird-orbit-1">
        <ForestBirdSvg className="w-12 h-6" wingDurationSec={1.1} />
      </div>

      <div
        className="absolute top-[20%] right-[16%] animate-bird-orbit-2"
        style={{ animationDelay: '-6s' }}
      >
        <ForestBirdSvg className="w-10 h-5 opacity-85" wingDurationSec={1.25} wingDelaySec={0.3} />
      </div>

      <div
        className="absolute top-[30%] right-[30%] animate-bird-orbit-3"
        style={{ animationDelay: '-3s' }}
      >
        <ForestBirdSvg className="w-8 h-4 opacity-75" wingDurationSec={1.0} wingDelaySec={0.5} />
      </div>

      <div className="absolute top-[52%] left-[12%] text-champagne-300/80 animate-butterfly">
        <GoldenButterflySvg className="w-5 h-5" />
      </div>

      {density === 'hero' && (
        <div
          className="absolute top-[12%] left-0 animate-bird-glide"
          style={{ animationDelay: '-5s' }}
        >
          <div className="flex items-center gap-6">
            <ForestBirdSvg className="w-7 h-3.5 opacity-75" wingDurationSec={1.2} />
            <div className="translate-y-2.5">
              <ForestBirdSvg className="w-5 h-2.5 opacity-60" wingDurationSec={1.05} wingDelaySec={0.35} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* 5. Nhãn chương chữ số La Mã thanh lịch */
export const ForestChapterDivider: React.FC<{
  roman: string;
  label: string;
  light?: boolean;
}> = ({ roman, label, light = false }) => (
  <div className="inline-flex items-center gap-3">
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.2em] px-3 py-1 rounded-full border ${
        light
          ? 'text-champagne-300 border-champagne-400/35 bg-forest-900/60'
          : 'text-forest-800 border-champagne-400/45 bg-champagne-100/50'
      }`}
    >
      <LeafIcon size={11} className={light ? 'text-champagne-400' : 'text-forest-600'} />
      CHƯƠNG {roman}
    </span>
    <span className="text-champagne-400 text-xs" aria-hidden="true">
      ◇
    </span>
    <span className="w-8 h-px bg-gradient-to-r from-champagne-400 to-transparent" />
    <span
      className={`text-xs font-semibold uppercase tracking-[0.22em] ${
        light ? 'text-champagne-200/90' : 'text-champagne-600'
      }`}
    >
      {label}
    </span>
  </div>
);
