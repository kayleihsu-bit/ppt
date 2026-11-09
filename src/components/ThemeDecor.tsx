import React from 'react';
import { ThemeConfig } from '../types/presentation';
import { getResolved, rgba } from '../data/themes';

/**
 * Decorative background shapes that give each layout family its own look.
 * Rendered behind slide content (z-index -1 inside an isolated slide frame).
 */
export const ThemeDecor: React.FC<{ theme: ThemeConfig }> = ({ theme }) => {
  const t = getResolved(theme);
  return (
    <>
      <FamilyDecor theme={theme} />
      <TopicMotifs theme={theme} />
    </>
  );
};

/** Faint topic icons (e.g. waves + fish for an ocean deck) placed in the background. */
const TopicMotifs: React.FC<{ theme: ThemeConfig }> = ({ theme }) => {
  const t = getResolved(theme);
  const icons = (t.motifIcons || []).filter((i) => i && i.includes(':')).slice(0, 3);
  if (!icons.length) return null;
  const opacity = t.isDark ? 0.14 : 0.1;
  const spots: React.CSSProperties[] = [
    { right: '-3%', bottom: '-8%', width: '30%', transform: 'rotate(-12deg)' },
    { right: '24%', top: '-6%', width: '11%', transform: 'rotate(14deg)' },
    { left: '-2%', bottom: '4%', width: '9%', transform: 'rotate(-20deg)' },
  ];
  return (
    <div className="vd-decor">
      {icons.map((icon, i) => {
        const [prefix, name] = icon.split(':');
        return (
          <img
            key={icon + i}
            src={`https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(t.accent)}`}
            alt=""
            loading="lazy"
            style={{ position: 'absolute', aspectRatio: '1', opacity: i === 0 ? opacity : opacity * 0.8, ...spots[i] }}
          />
        );
      })}
    </div>
  );
};

const FamilyDecor: React.FC<{ theme: ThemeConfig }> = ({ theme }) => {
  const t = getResolved(theme);
  const a = t.accent;

  switch (t.decor) {
    case 'top-bar':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '7px', background: a }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, width: '30%', height: '3px', background: rgba(a, 0.5) }} />
        </div>
      );
    case 'underline':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: '4.5%', left: '3%', width: '64px', height: '5px', background: a }} />
          <div style={{ position: 'absolute', bottom: '9%', left: '3%', right: '3%', height: '1px', background: rgba(t.textColor, 0.35) }} />
        </div>
      );
    case 'side-stripe':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '10px', background: a }} />
          <div style={{ position: 'absolute', top: 0, bottom: 0, left: '10px', width: '4px', background: rgba(a, 0.3) }} />
        </div>
      );
    case 'frame':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', inset: '12px', border: `1.5px solid ${rgba(a, 0.55)}`, borderRadius: t.radius }} />
          <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 80% 10%, ${rgba(a, 0.18)} 0%, transparent 55%)` }} />
        </div>
      );
    case 'grid':
      return (
        <div
          className="vd-decor"
          style={{
            backgroundImage: `linear-gradient(${rgba(a, 0.09)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(a, 0.09)} 1px, transparent 1px)`,
            backgroundSize: '28px 28px',
          }}
        />
      );
    case 'glow-dots':
      return (
        <div className="vd-decor">
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `radial-gradient(${rgba(a, 0.25)} 1px, transparent 1px)`,
              backgroundSize: '22px 22px',
            }}
          />
          <div style={{ position: 'absolute', top: '-30%', right: '-10%', width: '60%', height: '90%', background: `radial-gradient(circle, ${rgba(a, 0.28)} 0%, transparent 65%)` }} />
          <div style={{ position: 'absolute', bottom: '-35%', left: '-15%', width: '55%', height: '80%', background: `radial-gradient(circle, ${rgba(a, 0.16)} 0%, transparent 65%)` }} />
        </div>
      );
    case 'top-rule':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: '3%', left: '3%', right: '3%', height: '2px', background: a }} />
          <div style={{ position: 'absolute', top: 'calc(3% + 5px)', left: '3%', right: '3%', height: '1px', background: rgba(a, 0.5) }} />
          <div style={{ position: 'absolute', bottom: '3%', left: '3%', right: '3%', height: '1px', background: rgba(t.textColor, 0.25) }} />
        </div>
      );
    case 'circles':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: '-12%', right: '-6%', width: '28%', aspectRatio: '1', borderRadius: '50%', background: rgba(a, 0.22) }} />
          <div style={{ position: 'absolute', bottom: '-14%', left: '-5%', width: '22%', aspectRatio: '1', borderRadius: '50%', background: rgba(a, 0.15) }} />
          <div style={{ position: 'absolute', top: '40%', right: '4%', width: '5%', aspectRatio: '1', borderRadius: '50%', border: `4px solid ${rgba(a, 0.35)}` }} />
        </div>
      );
    case 'corner-blob':
      return (
        <div className="vd-decor">
          <div style={{ position: 'absolute', top: '-25%', right: '-15%', width: '55%', height: '80%', borderRadius: '50%', background: `radial-gradient(circle, ${rgba(a, 0.2)} 0%, transparent 70%)` }} />
          <div style={{ position: 'absolute', bottom: '-30%', left: '-10%', width: '45%', height: '70%', borderRadius: '50%', background: `radial-gradient(circle, ${rgba(a, 0.12)} 0%, transparent 70%)` }} />
        </div>
      );
    default:
      return null;
  }
};
