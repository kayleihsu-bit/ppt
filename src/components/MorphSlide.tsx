// "Morph" style: a corporate template where the same objects carry over between slides.
// The logo grows into a giant ring on the cover and shrinks into a badge, the contents cards
// fly to the left edge and become tabs, a colour panel sweeps in and a pinned polaroid swaps.
// In the presenter, shared objects use motion's layoutId so they glide between slides.
import React from 'react';
import { motion } from 'motion/react';
import { Coffee, Leaf, Globe, Rocket, Heart, Brain, Car, Plane, Cpu, Music, BookOpen, Briefcase, Camera, ShoppingBag, Utensils, Dumbbell, Landmark, Sun, Droplets, Building2, GraduationCap, Palette, Ship, Zap, Sparkles, Shield, TrendingUp, Users, Stethoscope, Trees } from 'lucide-react';

const ICONS: Record<string, React.ComponentType<any>> = { Coffee, Leaf, Globe, Rocket, Heart, Brain, Car, Plane, Cpu, Music, BookOpen, Briefcase, Camera, ShoppingBag, Utensils, Dumbbell, Landmark, Sun, Droplets, Building2, GraduationCap, Palette, Ship, Zap, Sparkles, Shield, TrendingUp, Users, Stethoscope, Trees };
import type { Slide, ThemeConfig, PresentationDeck } from '../types/presentation';
import { getResolved, luminance } from '../data/themes';
import { getStockImageForSlide } from '../utils/stockImages';

const cq = (n: number) => `${n}cqw`;
const EASE = [0.65, 0, 0.35, 1] as const;
const strip = (s: string) => (s || '').replace(/\*/g, '');

interface Props {
  slide: Slide;
  index: number;
  total: number;
  theme: ThemeConfig;
  deck?: Pick<PresentationDeck, 'slides' | 'brand' | 'title'>;
  animate?: boolean;
  onUpdate?: (patch: Partial<Slide>) => void;
}

/** Slide roles: cover, contents, content pages, closing. */
export function morphRoles(slides: Slide[]) {
  const agenda = slides.findIndex((s, i) => i > 0 && i < 3 && s.layout === 'grid-cards');
  let last = slides.length - 1;
  while (last > 0 && slides[last].layout === 'references') last--; // the Sources slide sits after the closing
  const closing = last > 1 && slides[last].layout === 'big-statement' ? last : -1;
  const content = slides.map((_, i) => i).filter((i) => i !== 0 && i !== agenda && i !== closing && slides[i].layout !== 'references');
  return { agenda, closing, content };
}

function darken(hex: string, amt: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (c: number) => Math.max(0, Math.round(c * (1 - amt)));
  return `#${((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`;
}

export const MorphSlide: React.FC<Props> = ({ slide, index, total, theme, deck, animate = false, onUpdate }) => {
  const t = getResolved(theme);
  const accent = t.accent;
  const deep = darken(accent, 0.45);
  const light = t.isDark ? '#f3f5f8' : t.bg;
  const ink = t.isDark ? '#14181f' : t.textColor;
  const muted = t.isDark ? '#5b6472' : t.muted;
  const highlight = luminance(accent) < 0.35 ? '#FFD66B' : '#ffffff';
  const head: React.CSSProperties = { fontFamily: "'Montserrat', 'Poppins', sans-serif", fontWeight: 700, letterSpacing: '0.01em' };
  const body: React.CSSProperties = { fontFamily: t.bodyFont };

  const [logoFailed, setLogoFailed] = React.useState(false);
  const slides = deck?.slides || [slide];
  const brand = deck?.brand;
  const { agenda, closing, content } = morphRoles(slides);
  const role = index === 0 ? 'cover' : index === agenda ? 'agenda' : index === closing ? 'closing' : 'content';
  const sections = content.map((i) => ({ i, title: strip(slides[i].title) }));
  // Show at most 6 tabs, keeping the current one in view
  const curPos = sections.findIndex((s) => s.i === index);
  const start = Math.max(0, Math.min(sections.length - 6, curPos - 2));
  const tabs = sections.slice(start, start + 6);

  const backup = getStockImageForSlide(slide.title, slide.eyebrow, slide.content || slide.subtitle, index, undefined, slide.imageSearchQuery, slide.visualSubject).url;
  const img = slide.imageUrl || backup;
  // If an online photo fails to load, swap in a library photo instead of leaving a gap
  const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== backup) e.currentTarget.src = backup;
  };

  // Shared objects only morph in the presenter
  const lid = (id: string) => (animate ? id : undefined);
  const glide = { layout: animate ? true : undefined, transition: { duration: 0.9, ease: EASE } };
  const init = (v: any) => (animate ? v : false);

  /** Logo: real brand logo, else the topic icon, else the first letter. */
  const Logo = ({ size }: { size: number }) => {
    const IconCmp = brand?.icon ? ICONS[brand.icon] : null;
    return (
      <div
        className="rounded-full flex items-center justify-center overflow-hidden shrink-0"
        style={{ width: cq(size), height: cq(size), background: '#fff', boxShadow: `0 0 0 ${cq(size * 0.07)} ${accent}33, 0 0.4cqw 1.2cqw rgba(0,0,0,0.18)` }}
      >
        {brand?.logoUrl && !logoFailed ? (
          <img src={brand.logoUrl} alt="" className="object-contain" style={{ width: '64%', height: '64%' }} onError={() => setLogoFailed(true)} />
        ) : IconCmp ? (
          <IconCmp style={{ width: '52%', height: '52%', color: accent }} strokeWidth={2.2} />
        ) : (
          <span style={{ ...head, color: accent, fontSize: cq(size * 0.45) }}>{strip(brand?.name || deck?.title || 'V').charAt(0)}</span>
        )}
      </div>
    );
  };

  const Edit = ({ field, value, style }: { field: 'title' | 'subtitle' | 'content'; value: string; style?: React.CSSProperties }) =>
    onUpdate ? (
      <span
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        className="outline-none focus:ring-1 focus:ring-white/40 rounded-sm cursor-text"
        style={style}
        onBlur={(e) => {
          const next = e.currentTarget.innerText.trim();
          if (next !== strip(value)) onUpdate({ [field]: next } as Partial<Slide>);
        }}
      >
        {strip(value)}
      </span>
    ) : (
      <span style={style}>{strip(value)}</span>
    );

  const rise = (delay: number) => ({
    initial: init({ opacity: 0, y: cq(2) }),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: EASE },
  });

  const Header = (
    <motion.div layoutId={lid('m-header')} {...glide} className="absolute flex items-center" style={{ right: '6%', top: '5%', height: cq(4.2) }}>
      <motion.div layoutId={lid('m-logo')} {...glide} style={{ zIndex: 2 }}>
        <Logo size={4.2} />
      </motion.div>
      <div
        className="flex items-center"
        style={{ marginLeft: cq(-1.2), height: cq(3), padding: `0 ${cq(2.4)} 0 ${cq(2)}`, background: `linear-gradient(90deg, ${accent}, ${darken(accent, 0.15)})`, borderRadius: `0 ${cq(1.5)} ${cq(1.5)} 0` }}
      >
        <span className="uppercase whitespace-nowrap" style={{ ...head, color: '#fff', fontSize: cq(1), letterSpacing: '0.12em' }}>
          {strip(brand?.name || deck?.title || '').slice(0, 32)}
        </span>
      </div>
    </motion.div>
  );

  // ======================= COVER =======================
  if (role === 'cover') {
    return (
      <div className="relative w-full aspect-[16/9] overflow-hidden" style={{ background: light, containerType: 'inline-size' } as React.CSSProperties}>
        {/* Diagonal colour panel */}
        <motion.div
          layoutId={lid('m-panel')}
          {...glide}
          className="absolute inset-0"
          style={{ background: `linear-gradient(120deg, ${darken(accent, 0.1)} 0%, ${accent} 55%, ${darken(accent, 0.25)} 100%)`, clipPath: 'polygon(28% 0, 100% 0, 100% 100%, 18% 100%)' }}
        />
        <div className="absolute" style={{ left: '20%', top: '62%', right: 0, height: '9%', background: 'rgba(255,255,255,0.12)', clipPath: 'polygon(4% 0, 100% 0, 100% 100%, 0 100%)' }} />
        {/* Photo on the left */}
        <motion.div
          className="absolute top-0 bottom-0 left-0 overflow-hidden"
          style={{ width: '40%', clipPath: 'polygon(0 0, 100% 0, 78% 100%, 0 100%)', background: deep }}
          initial={init({ x: '-100%' })}
          animate={{ x: 0 }}
          transition={{ duration: 1, delay: animate ? 1.9 : 0, ease: EASE }}
        >
          <img src={img} alt="" className="w-full h-full object-cover" onError={onImgError} />
        </motion.div>
        {/* Title */}
        <div className="absolute text-right" style={{ right: '7%', top: '30%', width: '48%' }}>
          <motion.div {...rise(animate ? 2.3 : 0)} className="uppercase" style={{ ...head, color: '#fff', fontSize: cq(strip(slide.title).length > 30 ? 3.6 : 4.6), lineHeight: 1.05 }}>
            <Edit field="title" value={slide.title} />
          </motion.div>
          {slide.subtitle && (
            <motion.div {...rise(animate ? 2.5 : 0)} style={{ ...body, color: 'rgba(255,255,255,0.85)', fontSize: cq(1.4), marginTop: cq(1.2) }}>
              <Edit field="subtitle" value={slide.subtitle} />
            </motion.div>
          )}
        </div>
        <motion.div {...rise(animate ? 2.6 : 0)} className="absolute uppercase" style={{ right: '7%', bottom: '9%', ...head, color: '#fff', fontSize: cq(1.05), letterSpacing: '0.16em' }}>
          {strip(brand?.name || '')}
        </motion.div>
        <div className="absolute flex gap-[0.6cqw]" style={{ right: '7%', top: '9%' }}>
          {[0, 1, 2].map((d) => (
            <span key={d} className="rounded-full" style={{ width: cq(0.8), height: cq(0.8), background: d === 0 ? deep : '#fff', opacity: d === 0 ? 1 : 0.6 }} />
          ))}
        </div>
        {/* Logo badge where the intro rings land */}
        <motion.div layoutId={lid('m-logo')} {...glide} className="absolute" style={{ left: '33%', bottom: '10%' }}>
          <Logo size={5.5} />
        </motion.div>

        {/* Intro (presenter only): tiny logo -> giant rings -> shrinks into the badge */}
        {animate && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{ background: light }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.5, delay: 2.0 }}
          >
            <motion.div
              className="relative flex items-center justify-center rounded-full"
              style={{ width: cq(44), height: cq(44) }}
              initial={{ scale: 0.06, x: 0, y: 0 }}
              animate={{ scale: [0.06, 0.06, 1, 1, 0.13], x: ['0%', '0%', '0%', '0%', '-40%'], y: ['0%', '0%', '0%', '0%', '58%'] }}
              transition={{ duration: 2.3, times: [0, 0.2, 0.5, 0.72, 1], ease: EASE }}
            >
              {[1, 0.78, 0.58].map((s, k) => (
                <div
                  key={k}
                  className="absolute rounded-full"
                  style={{ width: `${s * 100}%`, height: `${s * 100}%`, border: `${cq(k === 1 ? 5 : 2)} solid ${k === 1 ? accent : `${accent}55`}`, background: k === 2 ? `${accent}18` : 'transparent' }}
                />
              ))}
              <Logo size={10} />
            </motion.div>
          </motion.div>
        )}
      </div>
    );
  }

  // ======================= CONTENTS =======================
  if (role === 'agenda') {
    const n = Math.max(1, tabs.length);
    const w = Math.min(15, 80 / n);
    return (
      <div className="relative w-full aspect-[16/9] overflow-hidden" style={{ background: light, containerType: 'inline-size' } as React.CSSProperties}>
        <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, ${light} 55%, ${accent}14 100%)` }} />
        {Header}
        <motion.div {...rise(0.2)} className="absolute" style={{ left: '8%', top: '30%', ...head, color: ink, fontSize: cq(3.4) }}>
          <Edit field="title" value={slide.title || 'Contents'} />
        </motion.div>
        <div className="absolute flex flex-row-reverse gap-[1.2cqw]" style={{ right: '6%', top: '50%' }}>
          {tabs.map((s, k) => (
            <motion.div
              key={s.i}
              layoutId={lid(`m-tab-${s.i}`)}
              {...glide}
              className="flex flex-col justify-center overflow-hidden"
              style={{ width: cq(w), height: cq(7.5), padding: `0 ${cq(1.2)}`, background: k === 0 ? deep : `${accent}${['', 'cc', 'aa', '88', '66', '55'][k] || '55'}`, borderRadius: cq(0.5) }}
              initial={init({ opacity: 0, x: cq(6) })}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.3 + k * 0.25, ease: EASE }}
            >
              <span className="truncate" style={{ ...head, color: '#fff', fontSize: cq(1.15) }}>{s.title}</span>
              <span style={{ ...body, color: 'rgba(255,255,255,0.75)', fontSize: cq(0.8) }}>{String(k + start + 1).padStart(2, '0')}</span>
            </motion.div>
          ))}
        </div>
        {slide.subtitle && (
          <motion.div {...rise(0.4)} className="absolute" style={{ left: '8%', top: '41%', width: '40%', ...body, color: muted, fontSize: cq(1.2) }}>
            {strip(slide.subtitle)}
          </motion.div>
        )}
      </div>
    );
  }

  // ======================= SIDE TABS (content + closing) =======================
  const SideTabs = (
    <div className="absolute flex flex-col gap-[0.6cqw]" style={{ left: 0, top: '17%' }}>
      {tabs.map((s) => {
        const active = s.i === index;
        return (
          <motion.div
            key={s.i}
            layoutId={lid(`m-tab-${s.i}`)}
            {...glide}
            className="flex items-center justify-center overflow-hidden"
            style={{
              width: cq(active ? 4.4 : 3.4),
              height: cq(8.5),
              background: active ? deep : `${accent}66`,
              borderRadius: `0 ${cq(0.6)} ${cq(0.6)} 0`,
            }}
          >
            <span className="whitespace-nowrap" style={{ ...head, color: '#fff', fontSize: cq(0.85), writingMode: 'vertical-rl', transform: 'rotate(180deg)', maxHeight: cq(7.5), overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {s.title}
            </span>
          </motion.div>
        );
      })}
    </div>
  );

  // ======================= CLOSING =======================
  if (role === 'closing') {
    return (
      <div className="relative w-full aspect-[16/9] overflow-hidden" style={{ background: light, containerType: 'inline-size' } as React.CSSProperties}>
        <motion.div
          layoutId={lid('m-panel')}
          {...glide}
          className="absolute"
          style={{ left: '3%', top: '5%', right: '3%', bottom: '5%', background: `linear-gradient(135deg, ${deep}, ${accent})`, borderRadius: cq(1.2) }}
        />
        <div className="absolute flex flex-col items-center text-center" style={{ left: '12%', right: '12%', top: '22%' }}>
          <motion.div layoutId={lid('m-logo')} {...glide}>
            <Logo size={7} />
          </motion.div>
          <motion.div {...rise(0.5)} style={{ ...head, color: '#fff', fontSize: cq(3.8), lineHeight: 1.12, marginTop: cq(3) }}>
            <Edit field="content" value={slide.content || slide.title} />
          </motion.div>
          {slide.subtitle && (
            <motion.div {...rise(0.75)} style={{ ...body, color: highlight, fontSize: cq(1.4), marginTop: cq(1.6) }}>
              <Edit field="subtitle" value={slide.subtitle} />
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // ======================= CONTENT =======================
  const pos = Math.max(0, sections.findIndex((s) => s.i === index));
  const metrics = slide.metrics || [];
  const bullets = slide.bulletPoints || [];
  const cols = slide.columns || [];
  // The panel shifts a little each slide, so moving between slides is a smooth morph
  const panelRight = [5, 9, 6, 11][pos % 4];

  return (
    <div className="relative w-full aspect-[16/9] overflow-hidden" style={{ background: light, containerType: 'inline-size' } as React.CSSProperties}>
      <motion.div
        layoutId={lid('m-panel')}
        {...glide}
        className="absolute"
        style={{ left: '6%', top: '15%', right: `${panelRight}%`, bottom: '6%', background: `linear-gradient(120deg, ${deep} 0%, ${accent} 70%)`, borderRadius: cq(1) }}
      />
      {Header}
      {SideTabs}

      {/* Pinned polaroid */}
      <motion.div
        key={`photo-${slide.id}`}
        className="absolute"
        style={{ left: '10%', top: '24%', width: '27%', background: '#fff', padding: `${cq(0.9)} ${cq(0.9)} ${cq(2.6)}`, boxShadow: '0 1.2cqw 2.5cqw rgba(0,0,0,0.35)' }}
        initial={init({ x: cq(-30), rotate: -14, opacity: 0 })}
        animate={{ x: 0, rotate: pos % 2 ? 2.5 : -3, opacity: 1 }}
        transition={{ duration: 0.9, delay: animate ? 0.35 : 0, ease: EASE }}
      >
        <div className="overflow-hidden" style={{ aspectRatio: '4 / 3.4' }}>
          <img src={img} alt="" className="w-full h-full object-cover" onError={onImgError} />
        </div>
        <div className="absolute italic truncate" style={{ left: cq(1), right: cq(1), bottom: cq(0.7), ...body, color: '#555', fontSize: cq(0.9) }}>
          Fig. {String(pos + 1).padStart(2, '0')} · {strip(slide.imageCaption || slide.imageKeyword || slide.title).slice(0, 40)}
        </div>
        {/* push pin */}
        <div className="absolute rounded-full" style={{ right: cq(-0.6), top: cq(-0.9), width: cq(1.8), height: cq(1.8), background: 'radial-gradient(circle at 35% 35%, #ff8a8a, #d61f2c 60%, #8e0d16)', boxShadow: '0.2cqw 0.4cqw 0.6cqw rgba(0,0,0,0.4)' }} />
      </motion.div>

      {/* Text */}
      <div className="absolute" style={{ left: '42%', right: `${panelRight + 4}%`, top: '24%' }}>
        <motion.div {...rise(animate ? 0.55 : 0)} className="uppercase" style={{ ...head, color: highlight, fontSize: cq(strip(slide.title).length > 26 ? 2.4 : 2.9), lineHeight: 1.1 }}>
          <Edit field="title" value={slide.title} />
        </motion.div>
        {slide.subtitle && (
          <motion.div {...rise(animate ? 0.65 : 0)} style={{ ...head, color: highlight, opacity: 0.85, fontSize: cq(1.25), marginTop: cq(0.5), fontWeight: 600 }}>
            <Edit field="subtitle" value={slide.subtitle} />
          </motion.div>
        )}
        <motion.div {...rise(animate ? 0.75 : 0)} style={{ ...body, color: 'rgba(255,255,255,0.9)', fontSize: cq(1.15), lineHeight: 1.55, marginTop: cq(1.3) }}>
          <Edit field="content" value={slide.content} />
        </motion.div>

        {metrics.length > 0 ? (
          <div className="grid gap-[1.5cqw]" style={{ gridTemplateColumns: `repeat(${Math.min(3, metrics.length)}, minmax(0,1fr))`, marginTop: cq(2) }}>
            {metrics.slice(0, 3).map((m, i) => (
              <motion.div key={i} {...rise((animate ? 0.9 : 0) + i * 0.1)} style={{ borderTop: '1px solid rgba(255,255,255,0.35)', paddingTop: cq(0.7) }}>
                <div style={{ ...head, color: '#fff', fontSize: cq(2.6), lineHeight: 1 }}>{m.value}</div>
                <div style={{ ...body, color: 'rgba(255,255,255,0.75)', fontSize: cq(0.85), marginTop: cq(0.3) }}>{m.label}</div>
              </motion.div>
            ))}
          </div>
        ) : cols.length >= 2 ? (
          <div className="grid grid-cols-2 gap-[1.5cqw]" style={{ marginTop: cq(1.8) }}>
            {cols.slice(0, 2).map((c, i) => (
              <motion.div key={i} {...rise((animate ? 0.9 : 0) + i * 0.12)} style={{ background: 'rgba(255,255,255,0.1)', padding: cq(1), borderRadius: cq(0.5) }}>
                <div style={{ ...head, color: highlight, fontSize: cq(1.2) }}>{c.heading}</div>
                {c.points.slice(0, 4).map((p, k) => (
                  <div key={k} style={{ ...body, color: 'rgba(255,255,255,0.85)', fontSize: cq(0.95), marginTop: cq(0.4) }}>• {p}</div>
                ))}
              </motion.div>
            ))}
          </div>
        ) : (
          <div style={{ marginTop: cq(1.6) }} className="space-y-[0.7cqw]">
            {bullets.slice(0, 4).map((b, i) => (
              <motion.div key={i} {...rise((animate ? 0.9 : 0) + i * 0.1)} style={{ ...body, fontSize: cq(1.05), color: 'rgba(255,255,255,0.85)', borderLeft: `2px solid ${highlight}`, paddingLeft: cq(0.9) }}>
                {/* Label on its own line so long labels never overlap the text */}
                <div className="uppercase" style={{ ...head, color: highlight, fontSize: cq(0.75), letterSpacing: '0.12em' }}>{b.tag || String(i + 1).padStart(2, '0')}</div>
                <div>
                  <b style={{ color: '#fff' }}>{b.title}</b>
                  {b.desc ? ` — ${b.desc}` : ''}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      <div className="absolute" style={{ right: `${panelRight + 2}%`, bottom: '9%', ...body, color: 'rgba(255,255,255,0.6)', fontSize: cq(0.8) }}>
        {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </div>
    </div>
  );
};
