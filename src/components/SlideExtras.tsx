// Practice timer overlay for Present mode.
import React, { useEffect, useState } from 'react';
import { Mic, Timer } from 'lucide-react';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Practice timer for Present mode: time used vs the target talk length,
 * whether you're on pace for the current slide, and who's presenting it.
 */
export const TalkTimer: React.FC<{ minutes?: number; index: number; total: number; presenter?: string; corner?: 'top-left' | 'bottom-left' }> = ({ minutes, index, total, presenter, corner = 'bottom-left' }) => {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!minutes && !presenter) return null;

  const elapsed = (now - start) / 1000;
  const target = (minutes || 0) * 60;
  // Where you should be by the END of this slide
  const expected = target * ((index + 1) / Math.max(1, total));
  const startOfSlide = target * (index / Math.max(1, total));
  let pace = '';
  let colour = '#34d399';
  if (minutes) {
    if (elapsed > target) (pace = 'over time'), (colour = '#f87171');
    else if (elapsed > expected + 15) (pace = 'behind — speed up'), (colour = '#fbbf24');
    else if (elapsed < startOfSlide - 30) (pace = 'ahead — slow down'), (colour = '#60a5fa');
    else pace = 'on pace';
  }

  return (
    <div
      className={`fixed left-4 ${corner === 'top-left' ? 'top-4' : 'bottom-4'} z-[60] flex items-center gap-3 px-3 py-2 rounded-2xl text-white text-xs font-mono shadow-lg pointer-events-none`}
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)' }}
    >
      {presenter && (
        <span className="flex items-center gap-1.5 font-sans font-semibold">
          <Mic className="w-3.5 h-3.5" /> {presenter}
        </span>
      )}
      {minutes ? (
        <span className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5" />
          {fmt(elapsed)} / {fmt(target)}
          <span className="font-sans" style={{ color: colour }}>
            ● {pace}
          </span>
        </span>
      ) : null}
    </div>
  );
};

/**
 * Group mode: a coloured tab on the side of the slide showing whose part it is,
 * so the class (and the group) can see the split at a glance.
 */
export const PresenterTab: React.FC<{ name?: string; color: string; part?: number; parts?: number; mode?: 'fixed' | 'absolute' }> = ({ name, color, part, parts, mode = 'fixed' }) => {
  if (!name) return null;
  return (
    <div
      className={`${mode} right-0 top-1/2 -translate-y-1/2 z-[55] pointer-events-none flex items-center`}
      style={{ writingMode: 'vertical-rl' as any }}
    >
      <div className="rounded-l-xl px-1.5 py-3 text-white text-[11px] font-semibold tracking-wide shadow-lg flex items-center gap-2" style={{ background: color }}>
        <span>{name}</span>
        {part && parts ? <span className="opacity-80 font-normal">Part {part}/{parts}</span> : null}
      </div>
    </div>
  );
};
