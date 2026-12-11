import React, { useEffect, useState } from 'react';
import {
  RoyalOrnamentRule,
  RoyalSanctuaryCrest,
} from './ForestAtmosphere';

const SESSION_KEY = 'asa_grand_royal_intro_v1';

const shouldSkipIntro = (): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    if (window.sessionStorage.getItem(SESSION_KEY) === '1') return true;
  } catch {
    // Ignore storage access errors in private iframes
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  if (document.documentElement.dataset.motion === 'paused') return true;
  return false;
};

export const RoyalIntroCurtain: React.FC = () => {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'done'>(() =>
    shouldSkipIntro() ? 'done' : 'closed'
  );

  useEffect(() => {
    if (phase === 'done') return;

    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Ignore storage access errors
    }

    const openTimer = window.setTimeout(() => {
      setPhase('opening');
    }, 880);

    const finishTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1680);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(finishTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  const isOpening = phase === 'opening';

  return (
    <div
      role="presentation"
      onClick={() => setPhase('done')}
      aria-label="Mở màn giới thiệu ASA Grand"
      className={`fixed inset-0 z-[100] flex items-center justify-center cursor-pointer select-none overflow-hidden transition-opacity duration-500 ${
        isOpening ? 'pointer-events-none' : ''
      }`}
    >
      {/* Left Royal Emerald Curtain Panel */}
      <div
        className={`absolute inset-y-0 left-0 w-1/2 bg-[#06120D] border-r border-champagne-400/35 transition-transform duration-700 ease-in-out ${
          isOpening ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-6 left-6 right-0 border-y border-l border-champagne-300/25 pointer-events-none"
        />
      </div>

      {/* Right Royal Emerald Curtain Panel */}
      <div
        className={`absolute inset-y-0 right-0 w-1/2 bg-[#06120D] border-l border-champagne-400/35 transition-transform duration-700 ease-in-out ${
          isOpening ? 'translate-x-full' : 'translate-x-0'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-6 right-6 left-0 border-y border-r border-champagne-300/25 pointer-events-none"
        />
      </div>

      {/* Central Royal Crest Emblem */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-6 transition-all duration-500 ease-out ${
          isOpening ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
        }`}
      >
        <RoyalSanctuaryCrest
          size="lg"
          className="text-champagne-300 mb-4 drop-shadow-[0_6px_24px_rgba(200,162,83,0.28)]"
        />
        <span className="font-display text-2xl sm:text-3xl font-medium tracking-[0.26em] text-ivory-50 uppercase">
          ASA GRAND
        </span>
        <div className="my-3.5">
          <RoyalOrnamentRule light />
        </div>
        <p className="font-poetic italic text-base sm:text-lg text-champagne-200">
          Biệt Phủ Nghỉ Dưỡng Giữa Rừng Nguyên Sinh
        </p>
      </div>
    </div>
  );
};
