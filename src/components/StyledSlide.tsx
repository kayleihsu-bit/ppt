// Cinematic and Showcase slide styles.
// One component draws a slide in either style, used by the editor, the thumbnails and the presenter.
// All sizes use container units (cqw), so the slide looks identical at any size.
import React from 'react';
import { motion } from 'motion/react';
import type { Slide, ThemeConfig, DeckStyle, PresentationDeck } from '../types/presentation';
import { MorphSlide } from './MorphSlide';
import { BylinePill } from './SlideExtras';
import { getResolved, luminance } from '../data/themes';
import { getStockImageForSlide } from '../utils/stockImages';

interface StyledSlideProps {
  slide: Slide;
  index: number;
  total: number;
  theme: ThemeConfig;
  style: Exclude<DeckStyle, 'classic'>;
  /** Play entrance animations (presenter). Off in the editor and thumbnails. */
  animate?: boolean;
  /** Editor only: lets the user click a text block and type. */
  onUpdate?: (patch: Partial<Slide>) => void;
  deckTitle?: string;
  /** Whole deck (Morph style needs the other slides for its tabs, and the brand logo). */
  deck?: Pick<PresentationDeck, 'slides' | 'brand' | 'title'>;
}

const cq = (n: number) => `${n}cqw`;
const SERIF = /playfair|serif|lora|merriweather|dm serif/i;

/** "Create your *own* backpack" -> the starred word is drawn in the accent colour. */
export function stripStars(s: string) {
  return (s || '').replace(/\*/g, '');
}
function Highlight({ text, color }: { text: string; color: string }) {
  const parts = (text || '').split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('*') && p.endsWith('*') && p.length > 2 ? (
          <span key={i} style={{ color }}>
            {p.slice(1, -1)}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      )}
    </>
  );
}

/** Lighten a colour that would be too dark to read on a dark photo. */
function readableOnDark(hex: string): string {
  if (luminance(hex) > 0.3) return hex;
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.55);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export const StyledSlide: React.FC<StyledSlideProps> = (props) => {
  const { slide, index, total, theme, animate, onUpdate, deck } = props;
  const body =
    props.style === 'morph' ? (
      <MorphSlide slide={slide} index={index} total={total} theme={theme} deck={deck} animate={animate} onUpdate={onUpdate} />
    ) : (
      <StyledSlideInner {...props} />
    );
  if (!slide.byline) return body;
  // Cover byline: name(s), course, instructor, school, date
  return (
    <div className="relative" style={{ containerType: 'inline-size' } as React.CSSProperties}>
      {body}
      <BylinePill text={slide.byline} scaled />
    </div>
  );
};

const StyledSlideInner: React.FC<StyledSlideProps> = ({ slide, index, total, theme, style, animate = false, onUpdate, deckTitle }) => {
  const t = getResolved(theme);
  const backup = getStockImageForSlide(slide.title, slide.eyebrow, slide.content || slide.subtitle, index, undefined, slide.imageSearchQuery, slide.visualSubject).url;
  const img = slide.imageUrl || backup;
  const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== backup) e.currentTarget.src = backup;
  };

  // ---- animation helpers -------------------------------------------------
  const init = animate ? 'hidden' : false;
  const rise = (delay = 0, y = 2.5) => ({
    initial: init as any,
    animate: 'show',
    variants: {
      hidden: { opacity: 0, y: cq(y), filter: 'blur(8px)' },
      show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] } },
    },
  });
  const fade = (delay = 0) => ({
    initial: init as any,
    animate: 'show',
    variants: { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 1, delay } } },
  });
  /** Title that flies in word by word. */
  const Words = ({ text, color, accent, delay = 0.25, gap = 0.25 }: { text: string; color?: string; accent: string; delay?: number; gap?: number }) => {
    const words = (text || '').split(/\s+/).filter(Boolean);
    return (
      <>
        {words.map((w, i) => {
          const hl = w.startsWith('*') || w.endsWith('*');
          return (
            <motion.span
              key={`${i}-${w}`}
              className="inline-block"
              style={{ marginRight: `${gap}em`, color: hl ? accent : color }}
              initial={init as any}
              animate="show"
              variants={{
                hidden: { opacity: 0, y: '0.7em', filter: 'blur(10px)' },
                show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, delay: delay + i * 0.07, ease: [0.22, 1, 0.36, 1] } },
              }}
            >
              {w.replace(/\*/g, '')}
            </motion.span>
          );
        })}
      </>
    );
  };
  /** Editable text in the editor; plain text everywhere else. */
  const Edit = ({ field, value, className, style: st }: { field: 'title' | 'subtitle' | 'content'; value: string; className?: string; style?: React.CSSProperties }) =>
    onUpdate ? (
      <span
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        className={`outline-none focus:ring-1 focus:ring-white/40 rounded-sm cursor-text ${className || ''}`}
        style={st}
        onBlur={(e) => {
          const next = e.currentTarget.innerText.trim();
          if (next !== stripStars(value)) onUpdate({ [field]: next } as Partial<Slide>);
        }}
      >
        {stripStars(value)}
      </span>
    ) : (
      <span className={className} style={st}>
        <Highlight text={value} color={t.accent} />
      </span>
    );

  const kenBurns = {
    initial: animate ? { scale: 1.18, x: index % 2 ? '-2%' : '2%' } : false,
    animate: { scale: 1.04, x: '0%' },
    transition: { duration: 9, ease: 'easeOut' as const },
  };

  const layout = slide.layout;
  const bullets = slide.bulletPoints || [];
  const metrics = slide.metrics || [];
  const num = String(index + 1).padStart(2, '0');

  // =======================================================================
  // CINEMATIC: full-screen photo, dark grade, huge minimal type
  // =======================================================================
  if (style === 'cinematic') {
    const accent = readableOnDark(t.accent);
    const serif = SERIF.test(t.headingFont || '');
    const titleFont: React.CSSProperties = serif
      ? { fontFamily: t.headingFont, fontWeight: 700, letterSpacing: '-0.01em' }
      : { fontFamily: "'Bebas Neue', 'Montserrat', sans-serif", fontWeight: 400, letterSpacing: '0.02em', textTransform: 'uppercase' };
    const body: React.CSSProperties = { fontFamily: t.bodyFont, color: 'rgba(255,255,255,0.82)' };
    const side = index % 2 === 0 ? 'left' : 'right';
    const isCenter = ['hero-full', 'big-statement', 'showcase-fullscreen'].includes(layout);

    const Photo = (
      <div className="absolute inset-0 overflow-hidden">
        <motion.img src={img} alt="" onError={onImgError} className="absolute inset-0 w-full h-full object-cover" {...kenBurns} />
        <div
          className="absolute inset-0"
          style={{
            background: isCenter
              ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.72) 100%)'
              : side === 'left'
                ? 'linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0.1) 100%)'
                : 'linear-gradient(270deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0.1) 100%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.7), transparent)' }} />
      </div>
    );
    const Eyebrow = (
      <motion.div {...fade(0.1)} className="uppercase" style={{ fontFamily: t.bodyFont, fontSize: cq(1.05), letterSpacing: '0.3em', color: accent, fontWeight: 600 }}>
        {slide.eyebrow || num}
      </motion.div>
    );
    const Number = (m: { value: string; label: string }, i: number, size = 4.2) => (
      <motion.div key={i} {...rise(0.7 + i * 0.12)} className="min-w-0" style={{ borderTop: `1px solid rgba(255,255,255,0.3)`, paddingTop: cq(0.8) }}>
        <div style={{ ...titleFont, fontSize: cq(size), color: '#fff', lineHeight: 1 }}>{m.value}</div>
        <div className="uppercase" style={{ fontFamily: t.bodyFont, fontSize: cq(0.85), letterSpacing: '0.18em', color: 'rgba(255,255,255,0.65)', marginTop: cq(0.4) }}>
          {m.label}
        </div>
      </motion.div>
    );

    let inner: React.ReactNode;
    const statement = layout === 'big-statement';
    const bigText = statement ? slide.content || slide.title : slide.title;
    const subText = statement ? slide.subtitle : slide.subtitle || slide.content;
    const hasSides = bullets.length > 0 && !statement;
    if (isCenter) {
      // Big centred title, two side blurbs, numbers along the bottom (like a film poster)
      inner = (
        <>
          <div className="absolute inset-x-[8%] top-[11%] text-center">{Eyebrow}</div>
          <div
            className={`absolute top-1/2 -translate-y-1/2 text-center ${hasSides ? 'inset-x-[23%]' : 'inset-x-[6%]'}`}
            style={{ ...titleFont, fontSize: cq(stripStars(bigText).length > 28 ? (hasSides ? 4.4 : 5.4) : hasSides ? 6 : 7.2), lineHeight: 0.98, color: '#fff' }}
          >
            {onUpdate ? <Edit field={statement ? 'content' : 'title'} value={bigText} /> : <Words text={bigText} color="#fff" accent={accent} />}
            {subText && (
              <motion.div {...rise(0.9, 1.5)} className="mx-auto" style={{ ...body, fontSize: cq(1.35), lineHeight: 1.45, maxWidth: hasSides ? '100%' : '62%', marginTop: cq(1.6), textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
                <Edit field="subtitle" value={subText} />
              </motion.div>
            )}
          </div>
          {hasSides && bullets.slice(0, 2).map((b, i) => (
            <motion.div
              key={i}
              {...rise(1.1 + i * 0.15)}
              className={`absolute top-[46%] w-[17%] ${i === 0 ? 'left-[4%] text-left' : 'right-[4%] text-right'}`}
              style={{ fontFamily: t.bodyFont }}
            >
              <div className="uppercase" style={{ fontSize: cq(0.95), letterSpacing: '0.16em', color: accent, fontWeight: 700 }}>{b.title}</div>
              <div style={{ fontSize: cq(0.9), color: 'rgba(255,255,255,0.7)', lineHeight: 1.4, marginTop: cq(0.4) }}>{b.desc}</div>
            </motion.div>
          ))}
          {metrics.length > 0 && (
            <div className="absolute left-[6%] right-[6%] bottom-[8%] grid gap-[3%]" style={{ gridTemplateColumns: `repeat(${Math.min(3, metrics.length)}, minmax(0, 1fr))` }}>
              {metrics.slice(0, 3).map((m, i) => Number(m, i, 3.2))}
            </div>
          )}
        </>
      );
    } else if (layout === 'chart-metric' || layout === 'metric-trio') {
      inner = (
        <>
          <div className="absolute left-[6%] top-[10%] w-[60%] space-y-[1.2cqw]">
            {Eyebrow}
            <div style={{ ...titleFont, fontSize: cq(4.6), lineHeight: 1, color: '#fff' }}>
              {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent={accent} />}
            </div>
            <motion.div {...rise(0.6, 1.5)} style={{ ...body, fontSize: cq(1.3), lineHeight: 1.5, maxWidth: '85%' }}>
              <Edit field="content" value={slide.content} />
            </motion.div>
          </div>
          <div className="absolute left-[6%] right-[6%] bottom-[9%] grid gap-[4%]" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(3, metrics.length))}, minmax(0, 1fr))` }}>
            {metrics.slice(0, 3).map((m, i) => Number(m, i, 6.5))}
          </div>
        </>
      );
    } else if (layout === 'quote-spotlight') {
      inner = (
        <div className="absolute inset-x-[12%] top-1/2 -translate-y-1/2 text-center">
          <motion.div {...fade(0.1)} style={{ fontFamily: "'Playfair Display', serif", fontSize: cq(9), color: accent, lineHeight: 0.6 }}>“</motion.div>
          <motion.div {...rise(0.3)} style={{ fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontSize: cq(3.2), lineHeight: 1.3, color: '#fff' }}>
            {slide.quote?.text || slide.content}
          </motion.div>
          <motion.div {...fade(1)} className="uppercase" style={{ fontFamily: t.bodyFont, fontSize: cq(1), letterSpacing: '0.25em', color: accent, marginTop: cq(2) }}>
            {slide.quote?.author}
            {slide.quote?.role ? ` · ${slide.quote.role}` : ''}
          </motion.div>
        </div>
      );
    } else if (layout === 'comparison') {
      const cols = (slide.columns || []).slice(0, 2);
      inner = (
        <>
          <div className="absolute inset-x-[6%] top-[9%] text-center space-y-[0.8cqw]">
            {Eyebrow}
            <div style={{ ...titleFont, fontSize: cq(4.4), lineHeight: 1, color: '#fff' }}>
              {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent={accent} />}
            </div>
          </div>
          <div className="absolute left-[7%] right-[7%] top-[32%] grid grid-cols-2 gap-[6%] items-start">
            {cols.map((c, i) => (
              <motion.div
                key={i}
                {...rise(0.6 + i * 0.2)}
                className="rounded-[1cqw] backdrop-blur-md"
                style={{ background: i ? `${accent}22` : 'rgba(0,0,0,0.45)', border: `1px solid ${i ? accent : 'rgba(255,255,255,0.18)'}`, padding: cq(2) }}
              >
                <div style={{ ...titleFont, fontSize: cq(2.6), color: i ? accent : '#fff', lineHeight: 1 }}>{c.heading}</div>
                <div className="space-y-[0.7cqw]" style={{ marginTop: cq(1.2) }}>
                  {c.points.map((p, k) => (
                    <div key={k} style={{ ...body, fontSize: cq(1.15), lineHeight: 1.4, borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: cq(0.6) }}>
                      {p}
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
          <motion.div {...fade(1.2)} className="absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center" style={{ width: cq(5), height: cq(5), background: accent, color: '#000', fontFamily: t.bodyFont, fontWeight: 800, fontSize: cq(1.2) }}>
            VS
          </motion.div>
          {slide.content && (
            <motion.div {...fade(1.4)} className="absolute inset-x-[10%] bottom-[6%] text-center" style={{ ...body, fontSize: cq(1.2), color: '#fff' }}>
              {slide.content}
            </motion.div>
          )}
        </>
      );
    } else if (layout === 'timeline-milestone') {
      inner = (
        <>
          <div className="absolute left-[6%] top-[10%] w-[70%] space-y-[1cqw]">
            {Eyebrow}
            <div style={{ ...titleFont, fontSize: cq(4.6), lineHeight: 1, color: '#fff' }}>
              {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent={accent} />}
            </div>
          </div>
          <motion.div
            className="absolute left-[6%] right-[6%] top-[58%]"
            style={{ height: 1, background: 'rgba(255,255,255,0.45)', transformOrigin: 'left' }}
            initial={animate ? { scaleX: 0 } : false}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.4, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="absolute left-[6%] right-[6%] top-[58%] grid gap-[2%]" style={{ gridTemplateColumns: `repeat(${Math.max(1, bullets.length)}, minmax(0, 1fr))` }}>
            {bullets.map((b, i) => (
              <motion.div key={i} {...rise(0.8 + i * 0.15)} className="relative" style={{ paddingTop: cq(2) }}>
                <div className="absolute rounded-full" style={{ top: `-${0.55}cqw`, left: 0, width: cq(1.1), height: cq(1.1), background: accent, boxShadow: `0 0 1.5cqw ${accent}` }} />
                <div style={{ ...titleFont, fontSize: cq(2.2), color: accent, lineHeight: 1 }}>{b.tag || `0${i + 1}`}</div>
                <div style={{ fontFamily: t.bodyFont, fontSize: cq(1.15), color: '#fff', fontWeight: 600, marginTop: cq(0.6) }}>{b.title}</div>
                <div style={{ ...body, fontSize: cq(0.95), lineHeight: 1.4, marginTop: cq(0.3) }}>{b.desc}</div>
              </motion.div>
            ))}
          </div>
        </>
      );
    } else if (layout === 'grid-cards' || layout === 'three-pillars' || layout === 'supporting-aside') {
      const n = Math.max(1, bullets.length);
      inner = (
        <>
          <div className="absolute left-[6%] top-[9%] w-[62%] space-y-[1cqw]">
            {Eyebrow}
            <div style={{ ...titleFont, fontSize: cq(4.4), lineHeight: 1, color: '#fff' }}>
              {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent={accent} />}
            </div>
          </div>
          <div
            className="absolute left-[6%] right-[6%] bottom-[8%] grid gap-[1.6cqw]"
            style={{ gridTemplateColumns: `repeat(${n > 4 ? 3 : n}, minmax(0, 1fr))` }}
          >
            {bullets.map((b, i) => (
              <motion.div
                key={i}
                {...rise(0.6 + i * 0.12)}
                className="rounded-[0.8cqw] backdrop-blur-md"
                style={{ background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.15)', padding: cq(1.4) }}
              >
                <div className="uppercase" style={{ fontFamily: t.bodyFont, fontSize: cq(0.85), letterSpacing: '0.2em', color: accent, fontWeight: 700 }}>
                  {b.tag || `0${i + 1}`}
                </div>
                <div style={{ fontFamily: t.bodyFont, fontSize: cq(1.3), color: '#fff', fontWeight: 700, marginTop: cq(0.4) }}>{b.title}</div>
                <div style={{ ...body, fontSize: cq(n > 4 ? 0.9 : 1), lineHeight: 1.4, marginTop: cq(0.3) }}>{b.desc}</div>
              </motion.div>
            ))}
          </div>
        </>
      );
    } else {
      // Story: text on the dark side of the photo, sides alternate slide to slide
      inner = (
        <div className={`absolute top-1/2 -translate-y-1/2 w-[44%] space-y-[1.3cqw] ${side === 'left' ? 'left-[6%]' : 'right-[6%]'}`}>
          {Eyebrow}
          <div style={{ ...titleFont, fontSize: cq(stripStars(slide.title).length > 30 ? 3.8 : 5), lineHeight: 1, color: '#fff' }}>
            {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent={accent} />}
          </div>
          <motion.div {...rise(0.6, 1.5)} style={{ width: cq(5), height: 2, background: accent }} />
          <motion.div {...rise(0.7, 1.5)} style={{ ...body, fontSize: cq(1.3), lineHeight: 1.55 }}>
            <Edit field="content" value={slide.content} />
          </motion.div>
          <div className="space-y-[0.6cqw]">
            {bullets.slice(0, 3).map((b, i) => (
              <motion.div key={i} {...rise(0.9 + i * 0.12, 1.5)} style={{ fontFamily: t.bodyFont, fontSize: cq(1.05), color: 'rgba(255,255,255,0.75)', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: cq(0.6) }}>
                <span style={{ color: '#fff', fontWeight: 700 }}>{b.title}</span>
                {b.desc ? ` — ${b.desc}` : ''}
              </motion.div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="relative w-full aspect-[16/9] overflow-hidden bg-black select-text" style={{ containerType: 'inline-size' } as React.CSSProperties}>
        {Photo}
        {inner}
        <motion.div {...fade(1.2)} className="absolute bottom-[3%] right-[3%]" style={{ fontFamily: t.bodyFont, fontSize: cq(0.8), letterSpacing: '0.2em', color: 'rgba(255,255,255,0.5)' }}>
          {num} / {String(total).padStart(2, '0')}
        </motion.div>
      </div>
    );
  }

  // =======================================================================
  // SHOWCASE: product-website look. Light panel + accent panel + hero photo
  // =======================================================================
  const accent = t.accent;
  const onAccent = t.onAccent || '#fff';
  const light = t.isDark ? '#f4f4f2' : t.bg;
  const ink = t.isDark ? '#111111' : t.textColor;
  const muted = t.isDark ? '#666666' : t.muted;
  const head: React.CSSProperties = { fontFamily: "'Montserrat', 'Poppins', sans-serif", fontWeight: 700, letterSpacing: '-0.02em', color: ink, lineHeight: 1.02 };
  const small: React.CSSProperties = { fontFamily: "'Montserrat', 'Poppins', sans-serif", fontWeight: 700, fontSize: cq(0.85), letterSpacing: '0.18em', textTransform: 'uppercase' };
  const bodyS: React.CSSProperties = { fontFamily: t.bodyFont, color: muted, fontSize: cq(1.15), lineHeight: 1.5 };
  const isHero = ['hero-full', 'big-statement', 'showcase-fullscreen'].includes(layout);

  // Panel width changes a little per slide, so moving between slides feels like one continuous scene
  const panelW = [38, 34, 42, 36][index % 4];
  const panel = (
    <motion.div
      className="absolute top-0 right-0 bottom-0"
      style={{ background: accent }}
      initial={animate ? { width: '0%' } : false}
      animate={{ width: `${panelW}%` }}
      transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
    />
  );
  const NavBar = (
    <motion.div {...fade(1)} className="absolute bottom-0 flex items-center justify-between" style={{ left: '22%', width: `${100 - panelW - 22 + 12}%`, height: '9%', background: '#ffffff', padding: `0 ${cq(3)}`, color: ink }}>
      <span style={{ fontSize: cq(2), lineHeight: 1 }}>←</span>
      <span style={{ ...small, color: muted }}>{deckTitle ? stripStars(deckTitle).slice(0, 40) : ''}</span>
      <span style={{ fontSize: cq(2), lineHeight: 1 }}>→</span>
    </motion.div>
  );
  const Corner = (
    <>
      <motion.div {...fade(0.3)} className="absolute left-[5%] top-[7%]" style={{ ...small, color: ink, fontSize: cq(1.15), letterSpacing: '0.02em', textTransform: 'none', fontWeight: 800 }}>
        {stripStars(deckTitle || '').split(/[:—-]/)[0].slice(0, 28)}
      </motion.div>
      <motion.div {...fade(0.4)} className="absolute top-[7.5%] flex gap-[2.2cqw]" style={{ left: '30%' }}>
        {(slide.eyebrow || '').split('/').slice(-1).map((e, i) => (
          <span key={i} style={{ ...small, color: muted }}>{e.trim()}</span>
        ))}
      </motion.div>
      <motion.div {...fade(0.4)} className="absolute left-[5%] bottom-[3%]" style={{ ...small, color: muted }}>
        #{index + 1}
      </motion.div>
    </>
  );
  const ProductPhoto = (cls: string, st: React.CSSProperties, delay = 0.35) => (
    <motion.div
      className={`absolute overflow-hidden ${cls}`}
      style={{ ...st, borderRadius: cq(1.2), boxShadow: '0 3cqw 5cqw -1.5cqw rgba(0,0,0,0.45)' }}
      initial={animate ? { opacity: 0, x: cq(8), rotate: 4, scale: 0.92 } : false}
      animate={{ opacity: 1, x: 0, rotate: -2, scale: 1 }}
      transition={{ duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <img src={img} alt="" onError={onImgError} className="w-full h-full object-cover" />
    </motion.div>
  );

  let inner: React.ReactNode;
  if (isHero) {
    // "NEW   STYLE   →   ARNOLD": full photo with the title spread across it
    const words = stripStars(slide.title).toUpperCase().split(/\s+/).filter(Boolean);
    const spread = words.length >= 2 && words.length <= 4 && !onUpdate;
    inner = (
      <>
        <div className="absolute inset-0 overflow-hidden">
          <motion.img src={img} alt="" onError={onImgError} className="absolute inset-0 w-full h-full object-cover" {...kenBurns} />
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.25)' }} />
        </div>
        {spread ? (
          <div className="absolute inset-x-[6%] top-1/2 -translate-y-1/2 flex items-center justify-between">
            {words.map((w, i) => (
              <React.Fragment key={i}>
                {i === words.length - 1 && (
                  <motion.span {...fade(0.6 + i * 0.15)} style={{ color: '#fff', fontSize: cq(3.4), lineHeight: 1 }}>→</motion.span>
                )}
                <motion.span
                  initial={animate ? { opacity: 0, letterSpacing: '0.8em' } : false}
                  animate={{ opacity: 1, letterSpacing: '0.16em' }}
                  transition={{ duration: 1.2, delay: 0.3 + i * 0.15, ease: [0.22, 1, 0.36, 1] }}
                  style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: cq(3.4), color: '#fff', textShadow: '0 0.3cqw 1.5cqw rgba(0,0,0,0.35)' }}
                >
                  {w}
                </motion.span>
              </React.Fragment>
            ))}
          </div>
        ) : (
          <div className="absolute inset-x-[8%] top-1/2 -translate-y-1/2 text-center" style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: cq(4.6), color: '#fff', letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1.05 }}>
            {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color="#fff" accent="#fff" />}
          </div>
        )}
        {(slide.subtitle || slide.content) && (
          <motion.div {...rise(1.1, 1.5)} className="absolute inset-x-[20%] bottom-[12%] text-center" style={{ fontFamily: t.bodyFont, fontSize: cq(1.2), color: 'rgba(255,255,255,0.9)', lineHeight: 1.5 }}>
            <Edit field={layout === 'big-statement' ? 'content' : 'subtitle'} value={layout === 'big-statement' ? slide.content || slide.subtitle : slide.subtitle || slide.content} />
          </motion.div>
        )}
        <motion.div {...fade(0.3)} className="absolute left-[5%] top-[7%]" style={{ ...small, color: '#fff' }}>
          {slide.eyebrow || `#${index + 1}`}
        </motion.div>
        <motion.div {...fade(0.3)} className="absolute right-[5%] bottom-[5%]" style={{ ...small, color: 'rgba(255,255,255,0.8)' }}>
          #{index + 1} / {total}
        </motion.div>
      </>
    );
  } else if (layout === 'comparison') {
    const cols = (slide.columns || []).slice(0, 2);
    inner = (
      <>
        <motion.div className="absolute top-0 right-0 bottom-0" style={{ background: accent }} initial={animate ? { width: '0%' } : false} animate={{ width: '50%' }} transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }} />
        <div className="absolute inset-x-[5%] top-[7%] text-center" style={{ ...head, fontSize: cq(3.4), color: ink, mixBlendMode: 'normal' }}>
          <span style={{ background: light, padding: `0 ${cq(1.2)}` }}>
            {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color={ink} accent={accent} />}
          </span>
        </div>
        {cols.map((c, i) => (
          <motion.div key={i} {...rise(0.5 + i * 0.2)} className={`absolute top-[26%] w-[30%] ${i === 0 ? 'left-[5%]' : 'right-[5%] text-right'}`}>
            <div style={{ ...small, color: i ? onAccent : accent, fontSize: cq(1) }}>#{i + 1}</div>
            <div style={{ ...head, fontSize: cq(2.6), color: i ? onAccent : ink, marginTop: cq(0.5) }}>{c.heading}</div>
            <div className="space-y-[0.8cqw]" style={{ marginTop: cq(1.5) }}>
              {c.points.map((p, k) => (
                <div key={k} style={{ fontFamily: t.bodyFont, fontSize: cq(1.15), lineHeight: 1.4, color: i ? onAccent : muted, opacity: i ? 0.9 : 1 }}>
                  {p}
                </div>
              ))}
            </div>
          </motion.div>
        ))}
        {ProductPhoto('', { left: '37%', top: '28%', width: '26%', height: '50%' })}
        {slide.content && (
          <motion.div {...fade(1.2)} className="absolute inset-x-[25%] bottom-[7%] text-center" style={{ fontFamily: t.bodyFont, fontWeight: 600, fontSize: cq(1.15), color: ink, background: '#fff', padding: `${cq(0.8)} ${cq(1.5)}` }}>
            {slide.content}
          </motion.div>
        )}
      </>
    );
  } else if (layout === 'grid-cards' || layout === 'three-pillars' || layout === 'supporting-aside' || layout === 'timeline-milestone') {
    const n = Math.max(1, bullets.length);
    inner = (
      <>
        {panel}
        {Corner}
        <div className="absolute left-[5%] top-[17%]" style={{ width: `${100 - panelW - 10}%` }}>
          <div style={{ ...head, fontSize: cq(stripStars(slide.title).length > 32 ? 3.2 : 4) }}>
            {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color={ink} accent={accent} />}
          </div>
          {slide.subtitle && (
            <motion.div {...rise(0.6, 1.5)} style={{ ...bodyS, marginTop: cq(1.2) }}>
              <Edit field="subtitle" value={slide.subtitle} />
            </motion.div>
          )}
        </div>
        {ProductPhoto('', { right: '5%', top: '10%', width: `${panelW - 10}%`, height: '40%' })}
        <div className="absolute left-[5%] right-[5%] bottom-[7%] grid gap-[1.2cqw]" style={{ gridTemplateColumns: `repeat(${n > 4 ? 3 : n}, minmax(0, 1fr))` }}>
          {bullets.map((b, i) => (
            <motion.div key={i} {...rise(0.7 + i * 0.1)} style={{ background: '#ffffff', padding: cq(1.3), boxShadow: '0 1cqw 2.5cqw -1cqw rgba(0,0,0,0.25)' }}>
              <div style={{ ...small, color: accent }}>{b.tag || `#${i + 1}`}</div>
              <div style={{ ...head, fontSize: cq(1.45), marginTop: cq(0.5) }}>{b.title}</div>
              <div style={{ ...bodyS, fontSize: cq(n > 4 ? 0.9 : 1), marginTop: cq(0.4) }}>{b.desc}</div>
            </motion.div>
          ))}
        </div>
      </>
    );
  } else if (layout === 'quote-spotlight') {
    inner = (
      <>
        <div className="absolute inset-0" style={{ background: accent }} />
        <motion.div {...rise(0.3)} className="absolute left-[7%] top-1/2 -translate-y-1/2 w-[55%]" style={{ ...head, color: onAccent, fontSize: cq(3.4), lineHeight: 1.15 }}>
          “{slide.quote?.text || slide.content}”
          <div style={{ ...small, color: onAccent, opacity: 0.8, marginTop: cq(2) }}>
            {slide.quote?.author}
            {slide.quote?.role ? ` · ${slide.quote.role}` : ''}
          </div>
        </motion.div>
        {ProductPhoto('', { right: '7%', top: '18%', width: '28%', height: '64%' })}
      </>
    );
  } else {
    // Product page split: big headline left, photo across the seam, specs on the colour panel
    const specs = metrics.length ? metrics : bullets.slice(0, 3).map((b) => ({ label: b.tag || b.title, value: b.tag ? b.title : '' }));
    inner = (
      <>
        {panel}
        {Corner}
        <div className="absolute left-[5%] top-[24%]" style={{ width: `${100 - panelW - 22}%` }}>
          <div style={{ ...head, fontSize: cq(stripStars(slide.title).length > 30 ? 3.6 : 4.8) }}>
            {onUpdate ? <Edit field="title" value={slide.title} /> : <Words text={slide.title} color={ink} accent={accent} />}
          </div>
          <motion.div {...rise(0.7, 1.5)} style={{ ...bodyS, marginTop: cq(1.6), maxWidth: '90%' }}>
            <Edit field="content" value={slide.content} />
          </motion.div>
          {bullets.length > 0 && (
            <motion.div {...rise(0.9, 1.5)} className="flex items-center gap-[2cqw]" style={{ marginTop: cq(2.2) }}>
              <span style={{ ...small, background: accent, color: onAccent, padding: `${cq(1)} ${cq(2.2)}` }}>{bullets[0].title}</span>
              {bullets[1] && <span style={{ ...small, color: accent, borderTop: `2px solid ${accent}`, paddingTop: cq(0.6) }}>{bullets[1].title}</span>}
            </motion.div>
          )}
        </div>
        {ProductPhoto('', { left: `${100 - panelW - 16}%`, top: '20%', width: '27%', height: '58%' })}
        <div className="absolute text-right" style={{ right: '5%', top: '26%', width: `${panelW - 18}%` }}>
          <motion.div {...fade(0.8)} style={{ ...head, color: onAccent, opacity: 0.35, fontSize: cq(2.6) }}>#{index + 1}</motion.div>
          <motion.div {...rise(0.9, 1.5)} style={{ ...head, color: onAccent, fontSize: cq(1.8), marginTop: cq(0.4) }}>{slide.subtitle || slide.eyebrow?.split('/').pop()?.trim()}</motion.div>
          <div className="space-y-[1cqw]" style={{ marginTop: cq(1.6) }}>
            {specs.slice(0, 3).map((m, i) => (
              <motion.div key={i} {...rise(1 + i * 0.12, 1.5)}>
                <div style={{ fontFamily: t.bodyFont, fontSize: cq(0.95), color: onAccent, opacity: 0.8 }}>{m.label}</div>
                {m.value && <div style={{ ...head, color: onAccent, fontSize: cq(1.8) }}>{m.value}</div>}
              </motion.div>
            ))}
          </div>
        </div>
        {NavBar}
      </>
    );
  }

  return (
    <div className="relative w-full aspect-[16/9] overflow-hidden select-text" style={{ background: light, containerType: 'inline-size' } as React.CSSProperties}>
      {inner}
    </div>
  );
};
