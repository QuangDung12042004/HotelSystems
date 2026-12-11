import React, { useEffect, useRef, useState } from 'react';

export type RevealVariant =
  | 'unfold'
  | 'curtain'
  | 'fade-up'
  | 'slide-left'
  | 'slide-right'
  | 'zoom';

interface ScrollRevealProps {
  children: React.ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside' | 'footer';
}

const HIDDEN_CLASS_BY_VARIANT: Record<RevealVariant, string> = {
  unfold: 'reveal-unfold-hidden',
  curtain: 'reveal-curtain-hidden',
  'fade-up': 'reveal-fade-up-hidden',
  'slide-left': 'reveal-slide-left-hidden',
  'slide-right': 'reveal-slide-right-hidden',
  zoom: 'reveal-zoom-hidden',
};

const hasNoObserver = (): boolean =>
  typeof window === 'undefined' || typeof IntersectionObserver === 'undefined';

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  variant = 'unfold',
  delayMs = 0,
  className = '',
  as = 'div',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(hasNoObserver);

  useEffect(() => {
    if (isVisible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setIsVisible(true);
            observer.unobserve(entry.target);
            break;
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  const Component = as;
  const hiddenClass = HIDDEN_CLASS_BY_VARIANT[variant];

  return (
    <Component
      ref={ref as React.RefObject<never>}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal-base ${isVisible ? 'reveal-visible' : hiddenClass} ${className}`}
    >
      {children}
    </Component>
  );
};

/* Cập nhật thanh tiến độ cuộn trực tiếp bằng GPU transform scale3d qua rAF — 0 reflow & 0 setState khi cuộn */
export const ScrollProgressRibbon: React.FC = () => {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let cachedDocHeight = Math.max(
      0,
      document.documentElement.scrollHeight - document.documentElement.clientHeight
    );

    const measureDocHeight = () => {
      cachedDocHeight = Math.max(
        0,
        document.documentElement.scrollHeight - document.documentElement.clientHeight
      );
    };

    const updateProgress = () => {
      rafId = 0;
      const bar = barRef.current;
      if (!bar) return;
      const ratio =
        cachedDocHeight <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / cachedDocHeight));
      bar.style.transform = `scale3d(${ratio.toFixed(4)}, 1, 1)`;
    };

    const handleScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    const handleResize = () => {
      measureDocHeight();
      handleScroll();
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureDocHeight();
        handleScroll();
      });
      resizeObserver.observe(document.documentElement);
    }

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[2.5px] bg-transparent pointer-events-none"
    >
      <div
        ref={barRef}
        style={{ transform: 'scale3d(0, 1, 1)' }}
        className="h-full w-full origin-left bg-gradient-to-r from-champagne-300 via-champagne-500 to-champagne-200 will-change-transform"
      />
    </div>
  );
};
