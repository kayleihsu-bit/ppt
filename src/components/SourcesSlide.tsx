// The APA "Sources" slide. The list is rebuilt from the deck every time it's drawn,
// so changing or removing a photo updates the references by itself.
// Sized in container units (cqw), so it looks the same in the editor, thumbnails and Present mode.
import React from 'react';
import type { Slide, DeckBrand, ThemeConfig } from '../types/presentation';
import { getResolved } from '../data/themes';
import { buildReferences, italicParts } from '../utils/sources';

interface Props {
  slide: Slide;
  slides: Slide[];
  brand?: DeckBrand | null;
  theme: ThemeConfig;
  /** Use the deck's own dark/light look (classic decks) instead of the light paper look */
  matchTheme?: boolean;
}

export const SourcesSlide: React.FC<Props> = ({ slide, slides, brand, theme, matchTheme = false }) => {
  const t = getResolved(theme);
  const refs = buildReferences(slides, brand);
  const dark = matchTheme && t.isDark;
  const bg = matchTheme ? t.bg : t.isDark ? '#f4f4f2' : t.bg;
  const ink = dark ? t.textColor : t.isDark ? '#1c1c1c' : t.textColor;
  const muted = dark ? t.muted : t.isDark ? '#5c5c5c' : t.muted;
  // Shrink the text a little when there are lots of references
  const size = refs.length > 14 ? 1.05 : refs.length > 9 ? 1.2 : 1.4;
  const twoCols = refs.length > 7;

  return (
    <div
      className="relative w-full aspect-[16/9] overflow-hidden select-text"
      style={{ background: bg, color: ink, containerType: 'inline-size', fontFamily: t.bodyFont } as React.CSSProperties}
    >
      <div className="absolute left-0 top-0 h-full" style={{ width: '1.1cqw', background: t.accent }} />
      <div className="absolute inset-0" style={{ padding: '4.5cqw 6cqw 4cqw 7.5cqw' }}>
        <div style={{ fontSize: '1.15cqw', letterSpacing: '0.25em', color: t.accent, fontWeight: 700, textTransform: 'uppercase' }}>
          {slide.eyebrow || 'References'}
        </div>
        <div style={{ fontFamily: t.headingFont, fontSize: '4.2cqw', fontWeight: 700, lineHeight: 1.05, marginTop: '0.6cqw' }}>{(slide.title || 'Sources').replace(/\*/g, '')}</div>
        <div
          style={{
            marginTop: '2.4cqw',
            columnCount: twoCols ? 2 : 1,
            columnGap: '4cqw',
            fontSize: `${size}cqw`,
            lineHeight: 1.45,
          }}
        >
          {refs.map((r, i) => (
            <p
              key={i}
              style={{ margin: `0 0 ${size * 0.7}cqw`, paddingLeft: '2.2cqw', textIndent: '-2.2cqw', breakInside: 'avoid', overflowWrap: 'anywhere' }}
            >
              {italicParts(r).map((p, k) => (p.italic ? <i key={k}>{p.text}</i> : <React.Fragment key={k}>{p.text}</React.Fragment>))}
            </p>
          ))}
        </div>
        <div className="absolute" style={{ left: '7.5cqw', bottom: '2.4cqw', fontSize: '0.95cqw', color: muted }}>
          APA 7th edition · photo credits update automatically when you change a photo
        </div>
      </div>
    </div>
  );
};
