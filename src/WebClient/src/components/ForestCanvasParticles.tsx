import React, { useEffect, useRef } from 'react';

interface FireflyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  emerald: boolean;
}

interface PetalLeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  swayPhase: number;
  color: string;
  alpha: number;
}

const createGlowSprite = (innerColor: string, midColor: string): HTMLCanvasElement => {
  const size = 32;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (octx) {
    const c = size / 2;
    const grad = octx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.32, midColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
  }
  return off;
};

/**
 * 1 Canvas duy nhất cố định theo kích thước viewport (zero 2500px full-page canvas).
 * Pre-render sprite 32x32 giúp mỗi khung hình vẽ dưới 1ms, cuộn mượt 60fps.
 */
export const AmbientForestCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const goldSprite = createGlowSprite('#FFFDF2', 'rgba(229, 207, 160, 0.52)');
    const emeraldSprite = createGlowSprite('#ECFFF7', 'rgba(110, 231, 183, 0.42)');

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const syncSize = () => {
      width = Math.max(window.innerWidth, 320);
      height = Math.max(window.innerHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();

    const fireflies: FireflyParticle[] = Array.from({ length: 22 }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.36,
      vy: (Math.random() - 0.5) * 0.28 - 0.06,
      size: 14 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.025,
      emerald: idx % 4 === 0,
    }));

    const leafPalette = ['#D8B974', '#C8A253', '#A9CFBD', '#EFE0BC'];
    const leaves: PetalLeafParticle[] = Array.from({ length: 8 }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0.22 + Math.random() * 0.38,
      vy: 0.35 + Math.random() * 0.45,
      size: 4.5 + Math.random() * 4.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.025,
      swayPhase: Math.random() * Math.PI * 2,
      color: leafPalette[idx % leafPalette.length],
      alpha: 0.28 + Math.random() * 0.26,
    }));

    let rafId = 0;

    const tick = () => {
      rafId = 0;

      if (document.hidden || document.documentElement.dataset.motion === 'paused') {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Đom đóm lấp lánh dịu nhẹ (dùng pre-rendered sprite, 0 createRadialGradient)
      for (const f of fireflies) {
        f.phase += f.speed;
        f.x += f.vx + Math.sin(f.phase * 0.65) * 0.25;
        f.y += f.vy + Math.cos(f.phase * 0.5) * 0.22;

        if (f.x < -20) f.x = width + 20;
        if (f.x > width + 20) f.x = -20;
        if (f.y < -20) f.y = height + 20;
        if (f.y > height + 20) f.y = -20;

        ctx.globalAlpha = 0.2 + ((Math.sin(f.phase) + 1) * 0.5) * 0.62;
        const sprite = f.emerald ? emeraldSprite : goldSprite;
        const half = f.size * 0.5;
        ctx.drawImage(sprite, f.x - half, f.y - half, f.size, f.size);
      }

      // 2. Lá vàng & phấn hoa trôi chậm
      for (const leaf of leaves) {
        leaf.swayPhase += 0.02;
        leaf.x += leaf.vx + Math.sin(leaf.swayPhase) * 0.35;
        leaf.y += leaf.vy;
        leaf.angle += leaf.spin;

        if (leaf.y > height + 20) {
          leaf.y = -16;
          leaf.x = Math.random() * width;
        }
        if (leaf.x > width + 20) {
          leaf.x = -16;
        }

        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.angle);
        ctx.globalAlpha = leaf.alpha;
        ctx.fillStyle = leaf.color;

        const s = leaf.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.8, -s * 0.15, 0, s);
        ctx.quadraticCurveTo(-s * 0.8, -s * 0.15, 0, -s);
        ctx.fill();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === 0 && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      if (document.hidden && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        startLoop();
      }
    };

    const observer = new MutationObserver(() => {
      if (document.documentElement.dataset.motion === 'paused') {
        ctx.clearRect(0, 0, width, height);
      } else {
        startLoop();
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion'],
    });

    window.addEventListener('resize', syncSize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    startLoop();

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', syncSize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
};
