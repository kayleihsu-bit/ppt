import React from 'react';
import { Slide, SlideLayout, ThemeConfig, DeckStyle, DeckBrand } from '../types/presentation';
import { StyledSlide } from './StyledSlide';
import { SourcesSlide } from './SourcesSlide';
import { presenterList, presenterColor } from '../utils/group';
import { EconSlide } from './EconSlide';
import { getResolved } from '../data/themes';
import {
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Layers,
} from 'lucide-react';

interface SlideSidebarProps {
  slides: Slide[];
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
  onAddSlide: (layout?: SlideLayout) => void;
  onDuplicateSlide: (index: number) => void;
  onDeleteSlide: (index: number) => void;
  onMoveSlide: (index: number, direction: 'up' | 'down') => void;
  theme?: ThemeConfig;
  deckStyle?: DeckStyle;
  deckTitle?: string;
  deckBrand?: DeckBrand;
}

const LAYOUT_NAMES: Record<string, string> = {
  'hero-full': 'Cover',
  'hero-split': 'Story',
  'editorial-split': 'Story',
  'showcase-fullscreen': 'Showcase',
  'supporting-aside': 'Key points',
  'three-pillars': '3 key points',
  'chart-metric': 'Stats',
  'metric-trio': 'Stats',
  'timeline-milestone': 'Timeline',
  'quote-spotlight': 'Quote',
  comparison: 'Comparison',
  'grid-cards': 'Grid',
  'big-statement': 'Statement',
  references: 'Sources',
  'econ-graph': 'Econ graph',
};

/** A tiny drawing of the slide's real layout, so each thumbnail looks like its slide. */
const Thumb: React.FC<{ slide: Slide; accent: string; text: string; muted: string; bg: string; surface: string }> = ({ slide, accent, text, muted, bg, surface }) => {
  const card = { background: surface, border: `1px solid ${muted}33` };
  const bar = (w: string, c = muted, h = 2) => <div style={{ width: w, height: h, background: c, opacity: 0.55, borderRadius: 2 }} />;
  const title = (
    <div className="font-serif text-[9px] font-bold leading-tight line-clamp-2" style={{ color: text }}>
      {slide.title}
    </div>
  );
  const photo = (cls: string) =>
    slide.imageUrl ? (
      <img src={slide.imageUrl} alt="" className={`object-cover rounded-[3px] ${cls}`} />
    ) : (
      <div className={`rounded-[3px] ${cls}`} style={{ background: `${accent}33` }} />
    );
  const items = (n: number) => Array.from({ length: Math.max(1, n) });

  let body: React.ReactNode;
  switch (slide.layout) {
    case 'hero-full':
    case 'showcase-fullscreen':
      body = (
        <div className="relative w-full h-full rounded-[3px] overflow-hidden">
          {photo('absolute inset-0 w-full h-full')}
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 to-transparent" />
          <div className="relative p-1.5 max-w-[70%] font-serif text-[9px] font-bold leading-tight text-white line-clamp-3">{slide.title}</div>
        </div>
      );
      break;
    case 'big-statement':
      body = (
        <div className="flex flex-col justify-center h-full px-1 gap-1">
          {bar('22%', accent, 3)}
          <div className="font-serif text-[10px] font-bold leading-tight line-clamp-3" style={{ color: text }}>
            {slide.content || slide.title}
          </div>
        </div>
      );
      break;
    case 'comparison':
      body = (
        <div className="flex flex-col h-full gap-1">
          {title}
          <div className="grid grid-cols-2 gap-1 flex-1">
            {(slide.columns && slide.columns.length ? slide.columns.slice(0, 2) : [{ heading: 'A', points: [] }, { heading: 'B', points: [] }]).map((c, i) => (
              <div key={i} className="rounded-[3px] p-1 space-y-0.5" style={i ? { background: `${accent}22`, border: `1px solid ${accent}66` } : card}>
                <div className="text-[7px] font-bold truncate" style={{ color: i ? accent : text }}>{c.heading}</div>
                {items(Math.min(3, c.points.length || 2)).map((_, k) => <div key={k}>{bar('85%')}</div>)}
              </div>
            ))}
          </div>
        </div>
      );
      break;
    case 'grid-cards': {
      const n = Math.min(6, slide.bulletPoints.length || 4);
      body = (
        <div className="flex flex-col h-full gap-1">
          {title}
          <div className={`grid gap-[3px] flex-1 ${n === 4 || n <= 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {items(n).map((_, i) => (
              <div key={i} className="rounded-[2px] p-[3px] overflow-hidden" style={i % 3 === 0 ? { background: `${accent}22`, border: `1px solid ${accent}66` } : card}>
                <div className="text-[6px] font-bold uppercase truncate" style={{ color: accent }}>{slide.bulletPoints[i]?.tag || ''}</div>
                {bar('70%')}
              </div>
            ))}
          </div>
        </div>
      );
      break;
    }
    case 'timeline-milestone': {
      const n = Math.min(6, slide.bulletPoints.length || 4);
      body = (
        <div className="flex flex-col h-full gap-1">
          {title}
          <div className="relative flex-1 flex items-start pt-1.5">
            <div className="absolute left-0 right-0 top-[9px]" style={{ height: 1.5, background: accent, opacity: 0.6 }} />
            <div className="relative w-full flex justify-between">
              {items(n).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: `${90 / n}%` }}>
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: accent }} />
                  <div className="text-[6px] font-mono truncate max-w-full" style={{ color: muted }}>{slide.bulletPoints[i]?.tag || i + 1}</div>
                  {bar('90%')}
                </div>
              ))}
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'chart-metric':
    case 'metric-trio': {
      const vals = slide.metrics.slice(0, 3);
      body = (
        <div className="flex flex-col h-full gap-1">
          {title}
          <div className="flex-1 flex items-end gap-1 px-1">
            {items(vals.length || 3).map((_, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
                <div className="text-[6px] font-bold truncate max-w-full" style={{ color: accent }}>{vals[i]?.value}</div>
                <div className="w-full rounded-t-[2px]" style={{ height: `${40 + i * 20}%`, background: accent, opacity: 0.5 + i * 0.2 }} />
              </div>
            ))}
          </div>
        </div>
      );
      break;
    }
    case 'three-pillars':
    case 'supporting-aside':
      body = (
        <div className="flex flex-col h-full gap-1">
          {title}
          <div className="grid grid-cols-3 gap-1 flex-1">
            {items(3).map((_, i) => (
              <div key={i} className="rounded-[3px] p-1 space-y-0.5" style={card}>
                <div className="text-[6px] font-bold" style={{ color: accent }}>0{i + 1}</div>
                {bar('80%', text)}
                {bar('60%')}
              </div>
            ))}
          </div>
        </div>
      );
      break;
    case 'quote-spotlight':
      body = (
        <div className="flex h-full gap-1">
          <div className="flex-1 rounded-[3px] p-1" style={card}>
            <div className="font-serif text-[14px] leading-none" style={{ color: accent }}>“</div>
            <div className="font-serif italic text-[7px] leading-tight line-clamp-3" style={{ color: text }}>{slide.quote?.text || slide.title}</div>
          </div>
          {photo('w-1/3 h-full')}
        </div>
      );
      break;
    default:
      body = (
        <div className="flex h-full gap-1.5">
          <div className="flex-1 flex flex-col gap-1 min-w-0">
            {title}
            {bar('90%')}
            {bar('75%')}
            {bar('60%')}
          </div>
          {photo('w-[38%] h-full')}
        </div>
      );
  }

  return (
    <div className="w-full aspect-[16/9] rounded-xl p-1.5 overflow-hidden relative shadow-2xs" style={{ background: bg, border: `1px solid ${muted}40` }}>
      {body}
    </div>
  );
};

export const SlideSidebar: React.FC<SlideSidebarProps> = ({
  slides,
  activeSlideIndex,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
  theme,
  deckStyle,
  deckTitle,
  deckBrand,
}) => {
  const t = theme ? getResolved(theme) : null;
  const colours = {
    accent: t?.accent || '#d97706',
    text: t?.textColor || '#292524',
    muted: t?.muted || '#78716c',
    bg: t?.bg || '#fdfbf7',
    surface: t?.surface || '#ffffff',
  };
  return (
    <aside className="w-56 md:w-64 bg-[#fbf9f5] border-r border-stone-200/80 flex flex-col h-full shrink-0 select-none">
      {/* Sidebar Header */}
      <div className="p-3.5 border-b border-stone-200/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-600" />
          <span className="text-xs font-serif font-bold text-stone-800">
            Slides ({slides.length})
          </span>
        </div>
        <button
          onClick={() => onAddSlide('hero-split')}
          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs transition-colors shadow-2xs"
          title="Add New Slide"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Slide Thumbnails Scrollable List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {slides.map((slide, idx) => {
          const isActive = idx === activeSlideIndex;
          const who = slide.presenter ? presenterColor(slide.presenter, presenterList(slides)) : null;

          return (
            <div
              key={slide.id}
              onClick={() => onSelectSlide(idx)}
              className={`group relative p-2.5 rounded-2xl border transition-all cursor-pointer ${
                isActive
                  ? 'bg-white border-amber-400 shadow-md ring-2 ring-amber-200/50'
                  : 'bg-white/70 border-stone-200/70 hover:border-stone-300 hover:bg-white'
              }`}
              style={who ? { boxShadow: `inset 4px 0 0 ${who}` } : undefined}
            >
              {/* Slide Number Badge */}
              <div className="flex items-center justify-between text-[11px] font-sans mb-1.5">
                <span
                  className={`font-serif font-bold ${
                    isActive ? 'text-amber-800' : 'text-stone-400 group-hover:text-stone-600'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-stone-400 capitalize text-[10px] truncate max-w-[100px]">
                  {LAYOUT_NAMES[slide.layout] || slide.layout.replace(/-/g, ' ')}
                  {slide.presenter ? (
                    <span style={{ color: who || undefined }} className="font-semibold">
                      {' '}
                      · {slide.presenter}
                    </span>
                  ) : null}
                </span>
              </div>

              {/* Thumbnail: a mini version of the slide's actual layout */}
              {theme && slide.layout === 'econ-graph' ? (
                <div className="rounded-xl overflow-hidden border border-stone-200/80 shadow-2xs pointer-events-none">
                  <EconSlide slide={slide} theme={theme} matchTheme={!deckStyle || deckStyle === 'classic'} />
                </div>
              ) : theme && slide.layout === 'references' ? (
                <div className="rounded-xl overflow-hidden border border-stone-200/80 shadow-2xs pointer-events-none">
                  <SourcesSlide slide={slide} slides={slides} brand={deckBrand} theme={theme} matchTheme={!deckStyle || deckStyle === 'classic'} />
                </div>
              ) : theme && deckStyle && deckStyle !== 'classic' ? (
                <div className="rounded-xl overflow-hidden border border-stone-200/80 shadow-2xs pointer-events-none">
                  <StyledSlide slide={slide} index={idx} total={slides.length} theme={theme} style={deckStyle} deckTitle={deckTitle} deck={{ slides, brand: deckBrand, title: deckTitle || '' }} />
                </div>
              ) : (
                <Thumb slide={slide} {...colours} />
              )}

              {/* Hover Actions Bar */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-2 pt-1 border-t border-stone-100 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity text-stone-500"
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onMoveSlide(idx, 'up')}
                    disabled={idx === 0}
                    className="p-1 hover:text-stone-800 disabled:opacity-20"
                    title="Move Up"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onMoveSlide(idx, 'down')}
                    disabled={idx === slides.length - 1}
                    className="p-1 hover:text-stone-800 disabled:opacity-20"
                    title="Move Down"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onDuplicateSlide(idx)}
                    className="p-1 hover:text-amber-700 transition-colors"
                    title="Duplicate Slide"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {slides.length > 1 && (
                    <button
                      onClick={() => onDeleteSlide(idx)}
                      className="p-1 hover:text-red-600 transition-colors"
                      title="Delete Slide"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Slide Quick Bar */}
      <div className="p-3 border-t border-stone-200/80 bg-[#fbf9f5]">
        <button
          onClick={() => onAddSlide('three-pillars')}
          className="w-full py-2 px-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 flex items-center justify-center gap-2 transition-all shadow-xs"
        >
          <Plus className="w-3.5 h-3.5 text-amber-600" />
          <span>New Slide</span>
        </button>
      </div>
    </aside>
  );
};
