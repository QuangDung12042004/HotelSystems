import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { openCompareModal, openConciergeModal } from '../../../store/guestSlice';
import {
  BedIcon,
  CompareIcon,
  UtensilsIcon,
} from '../../../components/Icons';

/**
 * Compact thumb-friendly mobile bottom action dock (md:hidden).
 * Appears only after scrolling past the hero and stays well under the 15% mobile sticky height budget.
 */
export const MobileQuickDock: React.FC = () => {
  const dispatch = useAppDispatch();
  const compareCount = useAppSelector((state) => state.guest.compareRoomIds.length);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 460;
      setVisible((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-30 transform-gpu bg-[#071510]/95 border-t border-champagne-400/30 shadow-[0_-10px_30px_rgba(0,0,0,0.4)] px-3 pt-2 pb-safe">
      <div className="grid grid-cols-3 gap-2 items-center max-w-md mx-auto">
        <a
          href="#rooms"
          className="min-h-[42px] px-2 rounded-sm border border-champagne-400/25 bg-[#0B2017] text-ivory-100 text-[11px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <BedIcon size={14} className="text-champagne-300 shrink-0" />
          <span>5 Tầng phòng</span>
        </a>

        {compareCount > 0 ? (
          <button
            type="button"
            onClick={() => dispatch(openCompareModal())}
            className="min-h-[42px] px-2 rounded-sm border border-champagne-300/60 bg-[#0F291E] text-champagne-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <CompareIcon size={14} className="text-champagne-300 shrink-0" />
            <span>So sánh ({compareCount})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => dispatch(openConciergeModal('dining'))}
            className="min-h-[42px] px-2 rounded-sm border border-champagne-400/25 bg-[#0B2017] text-ivory-100 text-[11px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <UtensilsIcon size={14} className="text-champagne-300 shrink-0" />
            <span>Đặt bàn / Spa</span>
          </button>
        )}

        <a
          href="#rooms"
          className="min-h-[42px] px-3 rounded-sm bg-royal-gold btn-gold-shimmer text-[#06120D] text-[11px] font-bold uppercase tracking-[0.1em] flex items-center justify-center whitespace-nowrap shadow-gold-glow"
        >
          Đặt phòng
        </a>
      </div>
    </div>
  );
};
