import React from 'react';
import { BarChart3 } from 'lucide-react';
import type { Slide } from '../types/presentation';

/** Pull a number out of "68%", "$1.2B", "4.5x", "12,000" etc. Returns null if there isn't one. */
export function metricNumber(value: string): number | null {
  const m = String(value || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  let n = parseFloat(m[0]);
  const unit = String(value).slice((m.index || 0) + m[0].length).trim().toLowerCase();
  if (/^(k|thousand)/.test(unit)) n *= 1e3;
  else if (/^(m|mn|million)/.test(unit)) n *= 1e6;
  else if (/^(b|bn|billion)/.test(unit)) n *= 1e9;
  else if (/^(t|tn|trillion)/.test(unit)) n *= 1e12;
  return n;
}

/**
 * Bar chart drawn from the slide's REAL metric values (not a decorative fake).
 * Bars are scaled against each other when the values share a unit; otherwise each
 * metric gets a big-number tile, because bars of unrelated units would mislead.
 */
export const MetricChart: React.FC<{ slide: Slide; accent: string; large?: boolean }> = ({ slide, accent, large }) => {
  const metrics = (slide.metrics || []).slice(0, 4);
  const nums = metrics.map((m) => metricNumber(m.value));
  const unitOf = (v: string) => (v.includes('%') ? '%' : v.includes('$') ? '$' : /x\b/i.test(v) ? 'x' : '#');
  const sameUnit = metrics.length > 1 && nums.every((n) => n !== null && n >= 0) && new Set(metrics.map((m) => unitOf(m.value))).size === 1;
  const max = Math.max(...nums.map((n) => n || 0), 1);
  const title = slide.chartTitle || slide.title;

  return (
    <div className={`vd-keep w-full h-full ${large ? 'p-6' : 'p-4'} flex flex-col bg-stone-900/90 text-stone-100 rounded-2xl border border-stone-800`}>
      <div className={`flex items-center gap-1.5 pb-2 border-b border-stone-800 font-medium ${large ? 'text-sm' : 'text-xs'}`} style={{ color: accent }}>
        <BarChart3 className="w-4 h-4 shrink-0" />
        <span className="truncate">{title}</span>
      </div>

      {metrics.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-stone-400">Add numbers to this slide to draw a chart.</div>
      ) : sameUnit ? (
        <div className="flex-1 flex items-end justify-around gap-3 pt-4 min-h-0">
          {metrics.map((m, i) => {
            const pct = Math.max(6, Math.round(((nums[i] || 0) / max) * 100));
            return (
              <div key={i} className="flex-1 h-full flex flex-col justify-end items-center min-w-0">
                <span className={`font-bold font-mono ${large ? 'text-base' : 'text-xs'} mb-1`} style={{ color: accent }}>
                  {m.value}
                </span>
                <div
                  className="w-full max-w-[64px] rounded-t-md transition-all duration-700"
                  style={{ height: `${pct}%`, background: accent, opacity: 0.45 + (0.55 * (i + 1)) / metrics.length }}
                />
                <span className={`mt-1.5 text-center leading-tight text-stone-300 ${large ? 'text-xs' : 'text-[9px]'} line-clamp-2`}>{m.label}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 gap-2 pt-3 content-center">
          {metrics.map((m, i) => (
            <div key={i} className="flex items-baseline justify-between gap-3 border-b border-stone-800/70 pb-1.5 last:border-0">
              <span className={`text-stone-300 ${large ? 'text-sm' : 'text-[11px]'} truncate`}>{m.label}</span>
              <span className={`font-bold font-mono ${large ? 'text-2xl' : 'text-lg'}`} style={{ color: accent }}>
                {m.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
