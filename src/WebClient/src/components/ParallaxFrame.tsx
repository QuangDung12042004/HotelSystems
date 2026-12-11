import React, { useEffect, useRef } from 'react';

interface ParallaxFrameProps {
  children: React.ReactNode;
  className?: string;
  /** Maximum vertical parallax shift in pixels (compositor-only translate3d) */
  amplitude?: number;
}

/**
 * Compositor-only subtle parallax frame for editorial sanctuary photography.
 * Automatically yields to prefers-reduced-motion and paused motion mode.
 */
export const ParallaxFrame: React.FC<ParallaxFrameProps> = ({
  children,
  className = '',
  amplitude = 18,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    let isVisible = false;
    let viewportHeight = window.innerHeight || 900;

    const update = () => {
      rafId = 0;
      const node = containerRef.current;
      const inner = innerRef.current;
      if (!node || !inner) return;

      if (document.documentElement.getAttribute('data-motion') === 'paused') {
        inner.style.transform = 'translate3d(0, 0, 0) scale(1.06)';
        return;
      }

      const rect = node.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > viewportHeight + 60) return;

      const progress =
        (rect.top + rect.height * 0.5 - viewportHeight * 0.5) / (viewportHeight + rect.height);
      const offset = Math.max(-amplitude, Math.min(amplitude, progress * amplitude * 2.1));
      inner.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0) scale(1.08)`;
    };

    const schedule = () => {
      if (!isVisible) return;
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    const handleResize = () => {
      viewportHeight = window.innerHeight || 900;
      schedule();
    };

    const startListening = () => {
      if (isVisible) return;
      isVisible = true;
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', handleResize, { passive: true });
      schedule();
    };

    const stopListening = () => {
      if (!isVisible) return;
      isVisible = false;
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', handleResize);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry?.isIntersecting) {
            startListening();
          } else {
            stopListening();
          }
        },
        { rootMargin: '120px 0px 120px 0px' }
      );
      observer.observe(container);
    } else {
      startListening();
    }

    return () => {
      observer?.disconnect();
      stopListening();
    };
  }, [amplitude]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden contain-paint-layout ${className}`}
    >
      <div
        ref={innerRef}
        className="w-full h-full will-change-transform"
        style={{
          transform: 'translate3d(0, 0, 0) scale(1.06)',
          backfaceVisibility: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
};

interface ForestMistVeilProps {
  tone?: 'dark-to-light' | 'light-to-dark' | 'dark';
}

/**
 * Delicate drifting mountain mist veil bridging architectural sections.
 */
export const ForestMistVeil: React.FC<ForestMistVeilProps> = ({ tone = 'dark' }) => {
  const gradient =
    tone === 'dark-to-light'
      ? 'from-[#07140F]/20 via-champagne-200/15 to-transparent'
      : tone === 'light-to-dark'
      ? 'from-transparent via-champagne-300/15 to-[#07140F]/25'
      : 'from-transparent via-champagne-300/10 to-transparent';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-12 sm:h-16 w-full overflow-hidden -my-6 sm:-my-8 z-20 contain-paint-layout"
    >
      <div
        className={`absolute inset-x-[-10%] inset-y-0 bg-gradient-to-b ${gradient} animate-mist`}
      />
      <div className="absolute inset-x-10 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-champagne-400/35 to-transparent" />
    </div>
  );
};
