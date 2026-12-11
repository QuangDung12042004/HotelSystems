import React, { useEffect, useRef, useState } from 'react';

export const STORY_CHAPTERS = [
  { id: 'top', roman: 'I', label: 'Khởi hành' },
  { id: 'rooms', roman: 'II', label: 'Phòng & Villa' },
  { id: 'dining', roman: 'III', label: 'Ẩm thực' },
  { id: 'amenities', roman: 'IV', label: 'Trải nghiệm' },
  { id: 'reviews', roman: 'V', label: 'Dấu ấn' },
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
        threshold: 0.02,
        rootMargin: '0px 0px -10px 0px',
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
      className={`relative scroll-mt-0 overflow-x-clip ${
        id !== 'top' ? 'cv-section' : ''
      } ${bgClass} ${opened ? 'story-page-opened' : ''} ${className}`}
    >
      <div className="relative z-10">{children}</div>
    </section>
  );
};

/* Thanh chỉ mục chương tối giản, trong suốt ở mép phải — không che khuất ảnh hay nội dung */
export const ChapterPageRail: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);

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

  return (
    <aside
      aria-label="Điều hướng chương trang"
      className="hidden 2xl:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-3"
    >
      {STORY_CHAPTERS.map((chapter, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={chapter.id}
            type="button"
            onClick={() => scrollToChapter(idx)}
            aria-label={`Đi tới Chương ${chapter.roman}: ${chapter.label}`}
            className="group flex items-center gap-2.5 py-1"
          >
            <span
              className={`text-[11px] font-medium tracking-wide transition-opacity duration-200 ${
                isActive
                  ? 'opacity-95 text-champagne-500'
                  : 'opacity-0 group-hover:opacity-85 text-champagne-500'
              }`}
            >
              {chapter.label}
            </span>
            <span
              className={`block w-7 h-[2px] origin-right rounded-full transition-transform duration-300 ${
                isActive
                  ? 'scale-x-100 bg-champagne-500'
                  : 'scale-x-[0.36] bg-champagne-500/45 group-hover:scale-x-75 group-hover:bg-champagne-500/85'
              }`}
            />
          </button>
        );
      })}
    </aside>
  );
};
