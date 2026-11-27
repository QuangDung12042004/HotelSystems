import React, { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon, ChevronUpIcon, SparklesIcon } from './Icons';

export const STORY_CHAPTERS = [
  { id: 'top', roman: 'I', label: 'Cổng Rừng' },
  { id: 'rooms', roman: 'II', label: 'Biệt Thự & Phòng' },
  { id: 'dining', roman: 'III', label: 'Ẩm Thực Rừng Đêm' },
  { id: 'amenities', roman: 'IV', label: 'Hồ Bơi & Spa' },
  { id: 'reviews', roman: 'V', label: 'Dấu Ấn & Liên Hệ' },
] as const;

interface StoryPageProps {
  id: string;
  zIndex: number;
  bgClass: string;
  className?: string;
  children: React.ReactNode;
}

const hasNoObserver = (): boolean =>
  typeof window === 'undefined' || typeof IntersectionObserver === 'undefined';

/**
 * Mỗi StoryPage dùng 1 IntersectionObserver nhẹ để bật hiệu ứng mở trang 1 chạm mượt 60fps.
 * Không chạy scroll listener hay getBoundingClientRect() mỗi pixel.
 */
export const StoryPage: React.FC<StoryPageProps> = ({
  id,
  zIndex,
  bgClass,
  className = '',
  children,
}) => {
  const pageRef = useRef<HTMLElement | null>(null);
  const [opened, setOpened] = useState<boolean>(hasNoObserver);

  useEffect(() => {
    if (opened) return;
    const el = pageRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setOpened(true);
            observer.unobserve(entry.target);
            break;
          }
        }
      },
      {
        threshold: 0.04,
        rootMargin: '0px 0px -20px 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [opened]);

  return (
    <section
      id={id}
      ref={pageRef}
      style={{ zIndex }}
      className={`relative rounded-t-[32px] sm:rounded-t-[44px] -mt-8 sm:-mt-10 shadow-forest-page min-h-screen scroll-mt-0 overflow-x-clip ${bgClass} ${
        opened ? 'story-page-opened' : ''
      } ${className}`}
    >
      {/* Dải chỉ vàng champagne mở rộng mượt khi trang mới hiện ra */}
      <div
        aria-hidden="true"
        className="story-gold-rule pointer-events-none absolute top-0 inset-x-10 sm:inset-x-24 h-px bg-gradient-to-r from-transparent via-champagne-400/80 to-transparent z-30"
      />

      <div className="story-page-inner relative z-10">{children}</div>
    </section>
  );
};

export const ChapterPageRail: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [motionPaused, setMotionPaused] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const ratios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        let bestIndex = -1;
        let bestRatio = 0;

        STORY_CHAPTERS.forEach((chapter, idx) => {
          const ratio = ratios.get(chapter.id) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestIndex = idx;
          }
        });

        if (bestIndex >= 0) {
          setActiveIndex((prev) => (prev === bestIndex ? prev : bestIndex));
        }
      },
      {
        threshold: [0.15, 0.35, 0.6],
        rootMargin: '-12% 0px -35% 0px',
      }
    );

    for (const chapter of STORY_CHAPTERS) {
      const target = document.getElementById(chapter.id);
      if (target) observer.observe(target);
    }

    return () => observer.disconnect();
  }, []);

  const scrollToChapter = (index: number) => {
    const safeIdx = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, index));
    const el = document.getElementById(STORY_CHAPTERS[safeIdx].id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleMotion = () => {
    setMotionPaused((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.dataset.motion = 'paused';
      } else {
        delete document.documentElement.dataset.motion;
      }
      return next;
    });
  };

  return (
    <aside
      aria-label="Điều hướng chương trang"
      className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3 px-2.5 py-3.5 rounded-2xl bg-forest-950/85 border border-champagne-400/25 shadow-elevated text-white"
    >
      <div className="font-mono text-[10px] font-bold text-champagne-300 tracking-wider">
        {STORY_CHAPTERS[activeIndex].roman}
      </div>

      <button
        type="button"
        onClick={() => scrollToChapter(activeIndex - 1)}
        disabled={activeIndex === 0}
        title="Trang trước"
        aria-label="Trang trước"
        className="p-1 rounded-lg text-slate-300 hover:text-champagne-300 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition"
      >
        <ChevronUpIcon size={14} />
      </button>

      <div className="flex flex-col items-center gap-2.5 py-1">
        {STORY_CHAPTERS.map((chapter, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => scrollToChapter(idx)}
              aria-label={`Đi tới Chương ${chapter.roman}: ${chapter.label}`}
              className="group relative flex items-center justify-center p-1"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-2 h-6 bg-champagne-400 shadow-firefly-glow'
                    : 'w-2 h-2 bg-white/35 group-hover:bg-champagne-300 group-hover:scale-125'
                }`}
              />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all duration-200 absolute right-7 whitespace-nowrap px-2.5 py-1 rounded-lg bg-forest-950 border border-champagne-400/30 text-[11px] font-semibold text-champagne-200 shadow-elevated">
                Chương {chapter.roman} · {chapter.label}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => scrollToChapter(activeIndex + 1)}
        disabled={activeIndex === STORY_CHAPTERS.length - 1}
        title="Mở trang tiếp theo"
        aria-label="Mở trang tiếp theo"
        className="p-1 rounded-lg text-slate-300 hover:text-champagne-300 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition"
      >
        <ChevronDownIcon size={14} />
      </button>

      <div className="w-5 h-px bg-white/15" />

      <button
        type="button"
        onClick={toggleMotion}
        title={motionPaused ? 'Bật hiệu ứng động' : 'Tạm tắt hiệu ứng động'}
        aria-label={motionPaused ? 'Bật hiệu ứng động' : 'Tạm tắt hiệu ứng động'}
        className={`p-1.5 rounded-lg border text-[10px] font-semibold transition ${
          motionPaused
            ? 'border-white/15 text-slate-400 hover:text-white'
            : 'border-champagne-400/40 bg-champagne-500/15 text-champagne-300 hover:bg-champagne-500/25'
        }`}
      >
        <SparklesIcon size={13} />
      </button>
    </aside>
  );
};
