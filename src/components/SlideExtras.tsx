// Small overlays shared by every style: the cover byline and the practice timer.
import React, { useEffect, useState } from 'react';
import { Mic, Timer } from 'lucide-react';

/** "Kaylei Hsu · COMM 1100 · Instructor: … · BCIT · November 27, 2026" on the cover. */
export const BylinePill: React.FC<{ text: string; scaled?: boolean }> = ({ text, scaled }) => (
  <div
    className="absolute z-20 max-w-[80%] truncate rounded-full pointer-events-none"
    style={{
      left: scaled ? '2.5cqw' : 16,
      bottom: scaled ? '2.2cqw' : 56, // editor: sit above the slide's footer bar
      padding: scaled ? '0.45cqw 1.3cqw' : '4px 12px',
      fontSize: scaled ? '0.95cqw' : 11,
      background: 'rgba(0,0,0,0.55)',
      color: '#fff',
      backdropFilter: 'blur(6px)',
      letterSpacing: '0.02em',
    }}
  >
    {text}
  </div>
);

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
