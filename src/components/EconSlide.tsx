// An economics-graph slide: the explanation on the left, the diagram on the right.
// Sized in container units (cqw), so it looks the same in the editor, thumbnails and Present mode.
import React from 'react';
import type { Slide, ThemeConfig } from '../types/presentation';
import { getResolved } from '../data/themes';
import { EconGraphView, econNotes } from './EconGraphView';
import { guessEconGraph, graphAccent } from '../utils/econGraphs';

interface Props {
  slide: Slide;
  theme: ThemeConfig;
  /** Classic decks keep their own background; styled decks use the light paper look */
  matchTheme?: boolean;
}

export const EconSlide: React.FC<Props> = ({ slide, theme, matchTheme = false }) => {
  const t = getResolved(theme);
  const graph = slide.econGraph || guessEconGraph(`${slide.title} ${slide.content}`);
  const dark = matchTheme && t.isDark;
  const bg = matchTheme ? t.bg : t.isDark ? '#f4f4f2' : t.bg;
  const ink = dark || !t.isDark ? t.textColor : '#1c1c1c';
  const muted = dark || !t.isDark ? t.muted : '#5c5c5c';
  const notes = [graph.caption, ...econNotes(graph)].filter(Boolean) as string[];
  const bullets = (slide.bulletPoints || []).slice(0, 3);
  const title = (slide.title || '').replace(/\*/g, '');

  return (
    <div className="relative w-full aspect-[16/9] overflow-hidden select-text" style={{ background: bg, color: ink, containerType: 'inline-size', fontFamily: t.bodyFont } as React.CSSProperties}>
      <div className="absolute left-0 top-0 h-full" style={{ width: '1.1cqw', background: t.accent }} />
      {/* Explanation */}
      <div className="absolute" style={{ left: '6cqw', top: '5cqw', width: '31cqw', bottom: '4cqw' }}>
        {slide.eyebrow && (
          <div style={{ fontSize: '1.1cqw', letterSpacing: '0.22em', color: t.accent, fontWeight: 700, textTransform: 'uppercase' }}>{slide.eyebrow}</div>
        )}
        <div style={{ fontFamily: t.headingFont, fontSize: title.length > 40 ? '2.8cqw' : '3.4cqw', fontWeight: 700, lineHeight: 1.08, marginTop: '0.8cqw' }}>{title}</div>
        {slide.content && <p style={{ fontSize: '1.35cqw', lineHeight: 1.45, color: muted, marginTop: '1.4cqw' }}>{slide.content}</p>}
        <div style={{ marginTop: '1.6cqw', display: 'grid', gap: '1.1cqw' }}>
          {bullets.map((b, i) => (
            <div key={i} style={{ display: 'flex', gap: '1cqw', alignItems: 'flex-start' }}>
              <div
                style={{
                  flex: 'none',
                  width: '2.2cqw',
                  height: '2.2cqw',
                  borderRadius: '50%',
                  background: t.accent,
                  color: t.onAccent || '#fff',
                  fontSize: '1.1cqw',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {i + 1}
              </div>
              <div>
                <div style={{ fontSize: '1.35cqw', fontWeight: 700, lineHeight: 1.25 }}>{b.title}</div>
                {b.desc && <div style={{ fontSize: '1.15cqw', color: muted, lineHeight: 1.35, marginTop: '0.2cqw' }}>{b.desc}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Graph */}
      <div
        className="absolute"
        style={{ left: '40cqw', right: '4cqw', top: '4cqw', bottom: '4cqw', background: '#ffffff', borderRadius: '1.2cqw', boxShadow: '0 0.4cqw 2cqw rgba(0,0,0,0.10)', padding: '1.4cqw 1.6cqw', display: 'flex', flexDirection: 'column' }}
      >
        <div style={{ flex: 1, minHeight: 0 }}>
          <EconGraphView graph={graph} colors={{ ink: '#1c1c1c', muted: '#8a8a8a', accent: graphAccent(t.accent), font: t.bodyFont }} />
        </div>
        {notes.length > 0 && (
          <div style={{ fontSize: '1.05cqw', color: '#4a4a4a', lineHeight: 1.35, marginTop: '0.6cqw', textAlign: 'center' }}>{notes.join(' · ')}</div>
        )}
      </div>
    </div>
  );
};
