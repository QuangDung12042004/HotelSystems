import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ForestAudioEngine {
  ctx: AudioContext;
  masterGain: GainNode;
  chimeTimer: number | null;
}

const PENTATONIC_FREQS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.032;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

export const ForestAmbientAudio: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [supported, setSupported] = useState(true);
  const engineRef = useRef<ForestAudioEngine | null>(null);

  const stopEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engineRef.current = null;

    if (engine.chimeTimer !== null) {
      window.clearTimeout(engine.chimeTimer);
    }

    try {
      const now = engine.ctx.currentTime;
      engine.masterGain.gain.cancelScheduledValues(now);
      engine.masterGain.gain.setValueAtTime(engine.masterGain.gain.value, now);
      engine.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
      window.setTimeout(() => {
        void engine.ctx.close().catch(() => {});
      }, 500);
    } catch {
      void engine.ctx.close().catch(() => {});
    }
  }, []);

  useEffect(() => {
    return () => {
      stopEngine();
    };
  }, [stopEngine]);

  const startEngine = useCallback(() => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) {
      setSupported(false);
      return false;
    }

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.75);
    masterGain.connect(ctx.destination);

    const pinkBuffer = createPinkNoiseBuffer(ctx, 4);

    // Layer 1: Gentle Primeval Canopy Wind
    const windSource = ctx.createBufferSource();
    windSource.buffer = pinkBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 280;
    windFilter.Q.value = 0.7;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.08;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 110;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.75;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    // Layer 2: Soft Mountain Stream Babble
    const streamSource = ctx.createBufferSource();
    streamSource.buffer = pinkBuffer;
    streamSource.loop = true;

    const streamBand = ctx.createBiquadFilter();
    streamBand.type = 'bandpass';
    streamBand.frequency.value = 640;
    streamBand.Q.value = 1.4;

    const streamLfo = ctx.createOscillator();
    streamLfo.frequency.value = 0.16;
    const streamLfoGain = ctx.createGain();
    streamLfoGain.gain.value = 190;
    streamLfo.connect(streamLfoGain);
    streamLfoGain.connect(streamBand.frequency);

    const streamGain = ctx.createGain();
    streamGain.gain.value = 0.36;

    streamSource.connect(streamBand);
    streamBand.connect(streamGain);
    streamGain.connect(masterGain);

    windSource.start();
    streamSource.start();
    windLfo.start();
    streamLfo.start();

    const engine: ForestAudioEngine = {
      ctx,
      masterGain,
      chimeTimer: null,
    };
    engineRef.current = engine;

    // Layer 3: Subtle distant sanctuary harmonic chime
    const scheduleChime = () => {
      if (engineRef.current !== engine || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const freq =
        PENTATONIC_FREQS[Math.floor(Math.random() * PENTATONIC_FREQS.length)];

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(0.022, now + 0.14);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      osc.connect(noteGain);
      noteGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 2.9);

      engine.chimeTimer = window.setTimeout(
        scheduleChime,
        5200 + Math.random() * 4800
      );
    };

    engine.chimeTimer = window.setTimeout(scheduleChime, 2400);
    return true;
  }, []);

  const handleToggle = () => {
    if (isPlaying) {
      stopEngine();
      setIsPlaying(false);
    } else {
      const ok = startEngine();
      if (ok) {
        setIsPlaying(true);
      }
    }
  };

  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isPlaying}
      aria-label={
        isPlaying ? 'Tắt âm thanh rừng nguyên sinh' : 'Bật âm thanh rừng nguyên sinh'
      }
      title={isPlaying ? 'Tắt âm thanh rừng' : 'Nghe âm thanh rừng nguyên sinh'}
      className={`fixed bottom-[76px] right-4 md:bottom-6 md:right-6 z-30 min-h-[44px] px-3.5 sm:px-4 rounded-sm border transition-all duration-300 shadow-elevated inline-flex items-center gap-2.5 select-none ${
        isPlaying
          ? 'bg-[#091A13] border-champagne-300/80 text-champagne-200'
          : 'bg-[#091A13]/95 border-champagne-400/40 text-ivory-200/85 hover:border-champagne-300/80 hover:text-champagne-200'
      }`}
    >
      {/* Soundwave Bars / Muted Emblem */}
      <span
        aria-hidden="true"
        className="inline-flex items-end justify-center gap-[3px] w-4 h-4 pb-[2px]"
      >
        <span
          className={`w-[2px] rounded-full transition-all duration-300 ${
            isPlaying
              ? 'h-2.5 bg-champagne-300 animate-pulse'
              : 'h-1 bg-champagne-400/60'
          }`}
        />
        <span
          className={`w-[2px] rounded-full transition-all duration-300 ${
            isPlaying
              ? 'h-3.5 bg-champagne-200 animate-pulse'
              : 'h-2 bg-champagne-400/60'
          }`}
          style={isPlaying ? { animationDelay: '180ms' } : undefined}
        />
        <span
          className={`w-[2px] rounded-full transition-all duration-300 ${
            isPlaying
              ? 'h-2 bg-champagne-300 animate-pulse'
              : 'h-1.5 bg-champagne-400/60'
          }`}
          style={isPlaying ? { animationDelay: '360ms' } : undefined}
        />
      </span>

      <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap">
        {isPlaying ? 'Đang nghe rừng' : 'Âm thanh rừng'}
      </span>
    </button>
  );
};
