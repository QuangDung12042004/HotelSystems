import React, { useCallback, useRef, useState } from 'react';

interface DayNightCompareSliderProps {
  dayImage: string;
  nightImage: string;
  dayAlt: string;
  nightAlt: string;
}

export const DayNightCompareSlider: React.FC<DayNightCompareSliderProps> = ({
  dayImage,
  nightImage,
  dayAlt,
  nightAlt,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clipLayerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const dayCaptionRef = useRef<HTMLDivElement | null>(null);
  const nightCaptionRef = useRef<HTMLDivElement | null>(null);
  const dragRectRef = useRef<DOMRect | null>(null);
  const livePositionRef = useRef<number>(52);
  const rafRef = useRef<number>(0);

  const [position, setPosition] = useState<number>(52);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dayFailed, setDayFailed] = useState<boolean>(false);
  const [nightFailed, setNightFailed] = useState<boolean>(false);

  const applyVisualPosition = useCallback((pct: number) => {
    livePositionRef.current = pct;
    if (clipLayerRef.current) {
      clipLayerRef.current.style.clipPath = `inset(0 ${(100 - pct).toFixed(3)}% 0 0)`;
    }
    if (handleRef.current) {
      handleRef.current.style.left = `${pct.toFixed(3)}%`;
    }
    if (dayCaptionRef.current) {
      dayCaptionRef.current.style.opacity = pct > 18 ? '1' : '0.3';
    }
    if (nightCaptionRef.current) {
      nightCaptionRef.current.style.opacity = pct < 82 ? '1' : '0.3';
    }
  }, []);

  const scheduleDragPosition = useCallback(
    (clientX: number) => {
      const rect = dragRectRef.current ?? containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
      livePositionRef.current = pct;
      if (rafRef.current === 0) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          applyVisualPosition(livePositionRef.current);
        });
      }
    },
    [applyVisualPosition]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRectRef.current = containerRef.current?.getBoundingClientRect() ?? null;
    setIsDragging(true);
    scheduleDragPosition(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    scheduleDragPosition(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (rafRef.current !== 0) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    applyVisualPosition(livePositionRef.current);
    dragRectRef.current = null;
    setIsDragging(false);
    setPosition(livePositionRef.current);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((prev) => {
        const next = Math.max(0, prev - step);
        applyVisualPosition(next);
        return next;
      });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((prev) => {
        const next = Math.min(100, prev + step);
        applyVisualPosition(next);
        return next;
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      applyVisualPosition(0);
      setPosition(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      applyVisualPosition(100);
      setPosition(100);
    }
  };

  const activePreset: 'day' | 'split' | 'night' =
    position >= 88 ? 'day' : position <= 12 ? 'night' : 'split';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Royal Emerald Architectural Gallery Frame */}
      <div className="p-2 sm:p-3 rounded-md border border-champagne-500/45 bg-[#091A13] shadow-elevated">
        <div
          ref={containerRef}
          role="slider"
          tabIndex={0}
          aria-label="Kéo thanh trượt để chuyển đổi ảnh hồ bơi ban ngày và ban đêm"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="relative aspect-[4/3] sm:aspect-[16/10] w-full rounded-sm overflow-hidden select-none touch-none cursor-ew-resize bg-[#06120D] contain-paint-layout focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#091A13]"
        >
          {/* Base Layer: Night Scene (Full Frame — Visible on Right Side) */}
          {!nightFailed ? (
            <img
              src={nightImage}
              alt={nightAlt}
              draggable={false}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setNightFailed(true)}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#081B14] via-[#0B2017] to-[#06120D] flex items-center justify-center text-champagne-300 text-sm">
              Không gian hồ bơi rừng đêm
            </div>
          )}

          {/* Clipped Top Layer: Day Scene (Visible on Left Side: 0% → position%) */}
          <div
            ref={clipLayerRef}
            className={`absolute inset-0 overflow-hidden pointer-events-none ${
              isDragging ? 'will-change-[clip-path]' : 'transition-[clip-path] duration-300 ease-out'
            }`}
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            {!dayFailed ? (
              <img
                src={dayImage}
                alt={dayAlt}
                draggable={false}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setDayFailed(true)}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-forest-700 via-forest-800 to-[#091A13] flex items-center justify-center text-ivory-50 text-sm">
                Không gian hồ bơi bình minh
              </div>
            )}
          </div>

          {/* Subtle Inner Hairline Frame */}
          <div className="absolute inset-2.5 sm:inset-3 border border-champagne-300/25 pointer-events-none" />

          {/* Measured Bottom Contrast Scrim for Time-of-Day Captions */}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#06120D]/90 via-[#06120D]/45 to-transparent pointer-events-none" />

          {/* Clean Editorial Time Captions */}
          <div className="absolute inset-x-4 sm:inset-x-6 bottom-4 sm:bottom-5 flex items-end justify-between gap-3 sm:gap-4 pointer-events-none">
            <div
              ref={dayCaptionRef}
              className="transition-opacity duration-200 max-w-[46%]"
              style={{ opacity: position > 18 ? 1 : 0.3 }}
            >
              <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.2em] font-semibold text-champagne-300">
                Ban ngày · 06:30
              </div>
              <div className="font-display text-xs sm:text-base font-medium text-ivory-50 mt-0.5 leading-snug">
                Nắng sớm &amp; sương thung lũng
              </div>
            </div>

            <div
              ref={nightCaptionRef}
              className="text-right transition-opacity duration-200 max-w-[46%]"
              style={{ opacity: position < 82 ? 1 : 0.3 }}
            >
              <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.2em] font-semibold text-champagne-300">
                Ban đêm · 20:00
              </div>
              <div className="font-display text-xs sm:text-base font-medium text-ivory-50 mt-0.5 leading-snug">
                Ánh lồng đèn &amp; hồ nước phản chiếu
              </div>
            </div>
          </div>

          {/* Champagne-Gold Vertical Split Line + Tactile Drag Handle */}
          <div
            ref={handleRef}
            className={`absolute inset-y-0 z-10 pointer-events-none ${
              isDragging ? '' : 'transition-[left] duration-300 ease-out'
            }`}
            style={{ left: `${position}%` }}
          >
            {/* Vertical Champagne Hairline */}
            <div className="absolute inset-y-0 -translate-x-1/2 w-[2px] bg-gradient-to-b from-champagne-200/85 via-champagne-400 to-champagne-200/85 shadow-[0_0_16px_rgba(200,162,83,0.65)]" />

            {/* Tactile Royal Emerald & Gold Knob (48px mobile touch target) */}
            <div
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-11 sm:h-11 rounded-full bg-[#091A13]/95 border-2 border-champagne-300 text-champagne-200 shadow-elevated flex items-center justify-center transition-transform duration-150 ${
                isDragging ? 'scale-110 ring-4 ring-champagne-400/35' : 'scale-100'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="8 7 3 12 8 17" />
                <polyline points="16 7 21 12 16 17" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Preset Controls & Proof Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pt-1">
        <div
          className="grid grid-cols-3 sm:inline-flex items-center p-1 rounded-sm border border-champagne-500/40 bg-[#F2ECE0] shadow-soft w-full sm:w-fit"
          role="group"
          aria-label="Chọn góc nhìn ngày hoặc đêm"
        >
          <button
            type="button"
            onClick={() => {
              applyVisualPosition(100);
              setPosition(100);
            }}
            className={`min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 sm:py-1.5 rounded-sm text-xs font-semibold tracking-wide whitespace-nowrap transition-colors ${
              activePreset === 'day'
                ? 'bg-[#091A13] text-champagne-200'
                : 'text-forest-900/75 hover:text-forest-950'
            }`}
          >
            Ban ngày
          </button>
          <button
            type="button"
            onClick={() => {
              applyVisualPosition(50);
              setPosition(50);
            }}
            className={`min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 sm:py-1.5 rounded-sm text-xs font-semibold tracking-wide whitespace-nowrap transition-colors ${
              activePreset === 'split'
                ? 'bg-[#091A13] text-champagne-200'
                : 'text-forest-900/75 hover:text-forest-950'
            }`}
          >
            50 / 50
          </button>
          <button
            type="button"
            onClick={() => {
              applyVisualPosition(0);
              setPosition(0);
            }}
            className={`min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 sm:py-1.5 rounded-sm text-xs font-semibold tracking-wide whitespace-nowrap transition-colors ${
              activePreset === 'night'
                ? 'bg-[#091A13] text-champagne-200'
                : 'text-forest-900/75 hover:text-forest-950'
            }`}
          >
            Ban đêm
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 sm:gap-3 text-xs text-forest-900/70 tabular-nums">
          <span>
            <strong className="font-display text-sm text-forest-950">4.9 / 5</strong> từ 1.200+ du khách
          </span>
          <span aria-hidden="true" className="text-champagne-600/60">
            ◆
          </span>
          <span>
            <strong className="font-display text-sm text-forest-950">24/7</strong> Quản gia rừng
          </span>
        </div>
      </div>
    </div>
  );
};
