import React, { useState } from 'react';
import { Slide, SlideLayout, ThemeConfig, ThreeArchetype, PresentationDeck, DECK_STYLES } from '../types/presentation';
import { ThreeCanvas } from './ThreeCanvas';
import { ThemeDecor } from './ThemeDecor';
import { MetricChart } from './MetricChart';
import { StyledSlide } from './StyledSlide';
import { SourcesSlide } from './SourcesSlide';
import { presenterList, presenterColor, memberSlides } from '../utils/group';
import { EconSlide } from './EconSlide';
import { ECON_GRAPH_TYPES, guessEconGraph, type EconGraphType } from '../utils/econGraphs';
import { themeCssVars, getResolved } from '../data/themes';
import { searchImages, ImageResult } from '../utils/imageSearchClient';
import { getStockImageForSlide, CURATED_STOCK_PHOTOS, ALL_STOCK_PHOTOS } from '../utils/stockImages';
import {
  LayoutTemplate,
  Edit3,
  Quote,
  Clock,
  Maximize2,
  Wand2,
  Image as ImageIcon,
  Box,
  TrendingUp,
  RefreshCw,
  BarChart3,
  Palette,
  Camera,
  Layers,
  Sparkles,
  Search,
} from 'lucide-react';

interface SlideViewerProps {
  slide: Slide;
  theme: ThemeConfig;
  deck?: PresentationDeck;
  onUpdateSlide: (updated: Partial<Slide>) => void;
  onAiEnhance?: () => void;
  isAiEnhancing?: boolean;
  onPresent?: () => void;
  isReadOnly?: boolean;
}

export const SlideViewer: React.FC<SlideViewerProps> = ({
  slide,
  theme,
  deck,
  onUpdateSlide,
  onAiEnhance,
  isAiEnhancing = false,
  onPresent,
  isReadOnly = false,
}) => {
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [customSearchQuery, setCustomSearchQuery] = useState(slide.imageSearchQuery || '');
  const [webResults, setWebResults] = useState<ImageResult[]>([]);
  const [isSearchingWeb, setIsSearchingWeb] = useState(false);
  const [webSearchError, setWebSearchError] = useState<string | null>(null);
  const resolvedTheme = getResolved(theme);

  const runWebSearch = async (q: string) => {
    const query = q.trim() || slide.imageSearchQuery || slide.title;
    if (!query) return;
    setIsSearchingWeb(true);
    setWebSearchError(null);
    try {
      const results = await searchImages(query, 12);
      setWebResults(results);
      if (results.length === 0) setWebSearchError('No photos found online for that search. Try different words.');
    } catch (err: any) {
      setWebSearchError(err?.message || 'Image search failed.');
    } finally {
      setIsSearchingWeb(false);
    }
  };

  const openPhotoPicker = () => {
    const q = slide.imageSearchQuery || slide.title;
    setCustomSearchQuery(q);
    setShowPhotoPicker(true);
    runWebSearch(q);
  };

  // Layout selection options satisfying Rule 5
  const layouts: { id: SlideLayout; label: string; icon: string }[] = [
    { id: 'hero-split', label: 'Story & Visual', icon: '◧' },
    { id: 'hero-full', label: 'Hero Editorial', icon: '▣' },
    { id: 'editorial-split', label: 'Editorial Split', icon: '▥' },
    { id: 'chart-metric', label: 'Data & Charts', icon: '▦' },
    { id: 'three-pillars', label: '3 Pillars', icon: '▤' },
    { id: 'quote-spotlight', label: 'Quote Spotlight', icon: '❝' },
    { id: 'timeline-milestone', label: 'Roadmap', icon: '⇢' },
    { id: 'showcase-fullscreen', label: 'Full Stage', icon: '❖' },
    { id: 'comparison', label: 'Comparison', icon: '⇄' },
    { id: 'grid-cards', label: 'Grid', icon: '▦' },
    { id: 'big-statement', label: 'Statement', icon: '❗' },
    { id: 'econ-graph', label: 'Econ Graph', icon: '📈' },
  ];

  // Title boxes grow with the title (1-3 lines) so long titles are never cut off
  const titleRows = (text: string, perLine: number) => Math.min(3, Math.max(1, Math.ceil((text || '').length / perLine)));

  // Tailwind needs literal class names, so map item counts to grid classes
  const COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-5', 6: 'md:grid-cols-6' };
  const GRID_COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-2', 5: 'md:grid-cols-3', 6: 'md:grid-cols-3' };
  const updateBullet = (idx: number, patch: Partial<{ title: string; desc: string; tag: string }>) => {
    const newBullets = slide.bulletPoints.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onUpdateSlide({ bulletPoints: newBullets });
  };
  const columns = slide.columns && slide.columns.length
    ? slide.columns
    : [
        { heading: 'Option A', points: slide.bulletPoints.slice(0, 2).map((b) => b.title) },
        { heading: 'Option B', points: slide.bulletPoints.slice(2, 4).map((b) => b.title) },
      ];
  const updateColumn = (idx: number, patch: Partial<{ heading: string; points: string[] }>) => {
    onUpdateSlide({ columns: columns.map((c, i) => (i === idx ? { ...c, ...patch } : c)) });
  };

  const archetypes: { id: ThreeArchetype; label: string }[] = [
    { id: 'sculpted-ribbon', label: 'Sculpted Ribbon' },
    { id: 'organic-bloom', label: 'Organic Bloom' },
    { id: 'crystalline-gem', label: 'Rose Gem' },
    { id: 'serene-arch', label: 'Serene Arches' },
    { id: 'harmony-globe', label: 'Ringed Pearl' },
    { id: 'fluid-wave', label: 'Fluid Wave' },
  ];

  // Specific image resolution following Rules 2, 3, 4, 7
  const resolvedStock = getStockImageForSlide(
    slide.title,
    slide.eyebrow,
    slide.content || slide.subtitle,
    0,
    slide.imageUrl,
    slide.imageSearchQuery,
    slide.visualSubject
  );

  const currentImageUrl = slide.imageUrl || resolvedStock.url;
  const currentImageCaption = slide.imageCaption || resolvedStock.caption;
  const visualMode = slide.visualMode || (slide.layout === 'chart-metric' ? 'data-diagram' : 'stock-image');

  // Palette from design system or theme fallback (Rule 1)
  // The selected theme is the source of truth for colours (so switching themes always works)
  const designSystem = deck?.designSystem;
  const palette = {
    primary: resolvedTheme.textColor,
    secondary: resolvedTheme.muted,
    accent: resolvedTheme.accent,
    surface: resolvedTheme.surface,
    text: resolvedTheme.textColor,
  };

  // Render SVG Data Chart for Rule 5 ("Charts, diagrams and icons when they communicate better than photography")
  const renderDataChart = () => <MetricChart slide={slide} accent={palette.accent} />;

  // Dedicated Visual Frame Component (Non-overlapping, strictly isolated from text)
  const renderVisualStage = (customClasses = 'h-full min-h-[280px]') => (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border border-stone-200/90 shadow-md bg-white/70 backdrop-blur-md flex flex-col justify-between group ${customClasses}`}
    >
      {/* Visual Mode Switcher Pill */}
      <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 bg-white/95 border border-stone-200/90 rounded-full p-0.5 shadow-sm backdrop-blur-sm pointer-events-auto">
        <button
          onClick={() => onUpdateSlide({ visualMode: 'stock-image' })}
          className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-medium flex items-center gap-1 transition-all ${
            visualMode === 'stock-image'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs font-semibold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
          title="Display relevant stock photo"
        >
          <ImageIcon className="w-3 h-3 text-amber-600" />
          <span>Photo</span>
        </button>

        <button
          onClick={() => onUpdateSlide({ visualMode: 'data-diagram' })}
          className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-medium flex items-center gap-1 transition-all ${
            visualMode === 'data-diagram'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs font-semibold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
          title="Display diagram / chart visual"
        >
          <BarChart3 className="w-3 h-3 text-amber-600" />
          <span>Diagram</span>
        </button>

        <button
          onClick={() => onUpdateSlide({ visualMode: '3d-model' })}
          className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-medium flex items-center gap-1 transition-all ${
            visualMode === '3d-model'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs font-semibold'
              : 'text-stone-500 hover:text-stone-800'
          }`}
          title="Display interactive 3D model"
        >
          <Box className="w-3 h-3 text-amber-600" />
          <span>3D</span>
        </button>
      </div>

      {/* Change Photo Trigger */}
      {visualMode === 'stock-image' && !isReadOnly && (
        <button
          onClick={openPhotoPicker}
          className="absolute top-2.5 right-2.5 z-20 px-2 py-1 bg-white/95 hover:bg-white border border-stone-200 rounded-full text-[10px] font-sans text-stone-600 hover:text-stone-900 shadow-xs flex items-center gap-1 transition-all pointer-events-auto"
          title="Select or search specific stock photo"
        >
          <RefreshCw className="w-2.5 h-2.5" />
          <span>Change Photo</span>
        </button>
      )}

      {/* Visual Content */}
      <div className="relative w-full flex-1 overflow-hidden pointer-events-auto">
        {visualMode === 'stock-image' ? (
          <div className="relative w-full h-full min-h-[200px]">
            <img
              src={currentImageUrl}
              alt={slide.title || 'Presentation visual'}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-stone-950/70 via-stone-950/20 to-transparent pointer-events-none" />
          </div>
        ) : visualMode === 'data-diagram' ? (
          <div className="w-full h-full min-h-[200px] flex items-center justify-center p-2">
            {renderDataChart()}
          </div>
        ) : (
          <div className="w-full h-full min-h-[200px]">
            <ThreeCanvas
              archetype={slide.threeArchetype}
              materialFinish={slide.threeSettings.material}
              cameraPreset={slide.threeSettings.cameraAngle}
              animationSpeed={slide.threeSettings.animationSpeed}
              wireframe={slide.threeSettings.wireframe}
              explodedAmount={slide.threeSettings.exploded}
              compactControls={true}
              onExplodedChange={(val) =>
                onUpdateSlide({
                  threeSettings: { ...slide.threeSettings, exploded: val },
                })
              }
              onMaterialChange={(mat) =>
                onUpdateSlide({
                  threeSettings: { ...slide.threeSettings, material: mat },
                })
              }
              onCameraChange={(cam) =>
                onUpdateSlide({
                  threeSettings: { ...slide.threeSettings, cameraAngle: cam },
                })
              }
            />
          </div>
        )}
      </div>

      {/* Caption Tag Bar with Content-Specific Subject (Rule 2) */}
      <div className="px-3.5 py-1.5 bg-white/95 border-t border-stone-200 flex items-center justify-between text-[10px] font-sans text-stone-500 z-10 shrink-0">
        <span className="truncate max-w-[240px] text-stone-700 font-medium">
          {slide.visualSubject || currentImageCaption || (visualMode === 'stock-image' ? 'Topic Visual' : visualMode === 'data-diagram' ? 'Metric Synthesis' : `3D ${slide.threeArchetype}`)}
        </span>
        <span className="font-mono text-[9px] text-amber-700 uppercase">
          {visualMode === 'stock-image' ? (slide.imageCredit ? `Photo: ${slide.imageCredit}` : '16:9 Stock') : visualMode === 'data-diagram' ? 'Diagram' : '3D Geometry'}
        </span>
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-full flex flex-col bg-[#fdfbf7] overflow-hidden select-text">
      {/* Top Design System & Layout Bar (Rule 1 & Rule 5) */}
      <div className="h-12 border-b border-stone-200/80 bg-white/70 backdrop-blur-md px-4 flex items-center justify-between z-10 shrink-0">
        {/* Layout Options */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
          <span className="text-xs font-sans font-medium text-stone-500 mr-1 flex items-center gap-1">
            <LayoutTemplate className="w-3.5 h-3.5 text-amber-600" /> Layout:
          </span>
          {layouts.map((l) => (
            <button
              key={l.id}
              onClick={() =>
                onUpdateSlide(
                  l.id === 'econ-graph' && !slide.econGraph
                    ? { layout: l.id, econGraph: guessEconGraph(`${slide.title} ${slide.content} ${(slide.bulletPoints || []).map((b) => b.title).join(' ')}`) }
                    : { layout: l.id }
                )
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-sans transition-all flex items-center gap-1.5 ${
                slide.layout === l.id
                  ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <span className="text-xs opacity-75">{l.icon}</span>
              <span>{l.label}</span>
            </button>
          ))}
        </div>

        {/* Right Actions & Design System Palette Indicators */}
        <div className="flex items-center gap-2.5">
          {/* 3-5 Color Palette Swatches (Rule 1) */}
          <div
            className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100/90 border border-stone-200/80 text-[10px] text-stone-600 font-sans"
            title={`Theme: ${resolvedTheme.name}${designSystem?.name ? ` · ${designSystem.name}` : ''}`}
          >
            <Palette className="w-3 h-3 text-stone-500 mr-1" />
            <span className="font-medium mr-1.5">Palette:</span>
            <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: palette.primary }} title="Primary" />
            <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: palette.secondary }} title="Secondary" />
            <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: palette.accent }} title="Accent" />
            <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: palette.surface }} title="Surface" />
          </div>

          {onAiEnhance && (
            <button
              onClick={onAiEnhance}
              disabled={isAiEnhancing}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-medium text-amber-800 transition-all shadow-xs disabled:opacity-50"
              title="Enhance copy and flow with AI"
            >
              <Wand2 className={`w-3.5 h-3.5 text-amber-600 ${isAiEnhancing ? 'animate-spin' : ''}`} />
              <span>{isAiEnhancing ? 'Refining...' : 'Refine Text'}</span>
            </button>
          )}

          <select
            value={slide.threeArchetype}
            onChange={(e) => onUpdateSlide({ threeArchetype: e.target.value as ThreeArchetype })}
            className="px-2 py-1 bg-white border border-stone-200 text-xs text-stone-700 rounded-lg focus:outline-none focus:border-amber-400 font-sans shadow-xs"
            title="3D Model Sculpture"
          >
            {archetypes.map((a) => (
              <option key={a.id} value={a.id}>
                3D: {a.label}
              </option>
            ))}
          </select>

          {onPresent && (
            <button
              onClick={onPresent}
              className="flex items-center gap-1.5 px-3.5 py-1 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg transition-all shadow-xs cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Present
            </button>
          )}
        </div>
      </div>

      {/* Design System Metadata Banner (Rule 1, 2, 3) */}
      <div className="px-5 py-1.5 bg-stone-50 border-b border-stone-200/60 flex items-center justify-between text-[11px] text-stone-600">
        <div className="flex items-center gap-2 truncate">
          <Camera className="w-3 h-3 text-amber-600 shrink-0" />
          <span className="font-semibold text-stone-800">Visual Subject:</span>
          <span className="italic text-stone-700 truncate max-w-sm sm:max-w-md">
            "{slide.visualSubject || slide.title}"
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 text-stone-500 font-mono text-[10px]">
          <Search className="w-3 h-3 text-stone-400" />
          <span>Query:</span>
          <span className="bg-stone-200/70 text-stone-700 px-1.5 py-0.5 rounded">
            {slide.imageSearchQuery || 'slide content intent'}
          </span>
        </div>
      </div>

      {/* Main Slide Presentation Stage: 16:9 Aspect Ratio Frame */}
      <div className="flex-1 relative flex items-center justify-center p-3 sm:p-5 overflow-hidden">
        {/* Group mode: whose part this slide is */}
        {slide.presenter && deck && (() => {
          const list = presenterList(deck.slides, deck.presenters);
          const col = presenterColor(slide.presenter, list);
          const mine = memberSlides(deck.slides, slide.presenter);
          return (
            <div className="absolute right-0 top-1/2 -translate-y-1/2 z-20 rounded-l-xl px-1.5 py-3 text-white text-[11px] font-semibold shadow-md" style={{ background: col, writingMode: 'vertical-rl' as any }}>
              {slide.presenter} · slides {mine[0] + 1}–{mine[mine.length - 1] + 1}
            </div>
          );
        })()}
        {slide.layout === 'econ-graph' ? (
          <div className="w-full max-w-5xl space-y-2">
            <div className="rounded-2xl overflow-hidden shadow-xl border border-stone-200/90">
              <EconSlide slide={slide} theme={theme} matchTheme={!deck?.style || deck.style === 'classic'} />
            </div>
            {!isReadOnly && (() => {
              const g = slide.econGraph || guessEconGraph(`${slide.title} ${slide.content}`);
              const set = (patch: Partial<typeof g>) => onUpdateSlide({ econGraph: { ...g, ...patch } });
              const field = 'rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-300';
              return (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/80 border border-stone-200 px-3 py-2 text-[11px] text-stone-600">
                  <span className="font-semibold text-stone-800">📈 Graph:</span>
                  <select value={g.type} onChange={(e) => set({ type: e.target.value as EconGraphType })} className={field}>
                    {ECON_GRAPH_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} — {t.hint}
                      </option>
                    ))}
                  </select>
                  {(g.type === 'demand-shift' || g.type === 'supply-shift') && (
                    <select value={g.shift || 'increase'} onChange={(e) => set({ shift: e.target.value as 'increase' | 'decrease' })} className={field}>
                      <option value="increase">Increase (shifts right)</option>
                      <option value="decrease">Decrease (shifts left)</option>
                    </select>
                  )}
                  <input value={g.item || ''} onChange={(e) => set({ item: e.target.value })} placeholder="Product, e.g. Big Macs" className={`${field} w-36`} />
                  <input value={g.caption || ''} onChange={(e) => set({ caption: e.target.value })} placeholder="One-line caption under the graph" className={`${field} flex-1 min-w-[180px]`} />
                </div>
              );
            })()}
          </div>
        ) : slide.layout === 'references' ? (
          <div className="w-full max-w-5xl space-y-2">
            <div className="rounded-2xl overflow-hidden shadow-xl border border-stone-200/90">
              <SourcesSlide slide={slide} slides={deck?.slides || [slide]} brand={deck?.brand} theme={theme} matchTheme={!deck?.style || deck.style === 'classic'} />
            </div>
            <div className="text-[11px] text-stone-500 px-1">
              The reference list is built from your photos, logo and course files — change a photo and it updates. Add your own books or articles in the speaker notes, or edit the list after exporting to PowerPoint.
            </div>
          </div>
        ) : deck?.style && deck.style !== 'classic' ? (
          <div className="w-full max-w-5xl space-y-2">
            <div className="rounded-2xl overflow-hidden shadow-xl border border-stone-200/90">
              <StyledSlide
                slide={slide}
                index={Math.max(0, deck.slides.findIndex((s) => s.id === slide.id))}
                total={deck.slides.length}
                theme={theme}
                style={deck.style}
                deckTitle={deck.title}
                deck={deck}
                onUpdate={isReadOnly ? undefined : onUpdateSlide}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-stone-500 px-1">
              <span>
                {slide.presenter && <b className="text-amber-800">🎤 {slide.presenter} · </b>}
                {DECK_STYLES.find((d) => d.id === deck.style)?.label || 'Styled'} style · click the big text to edit it · press Present to see the animations
              </span>
              <button
                onClick={() => setIsEditingNotes(!isEditingNotes)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-600 hover:text-stone-900"
              >
                <Edit3 className="w-3 h-3 text-amber-600" />
                <span>{isEditingNotes ? 'Hide Notes' : 'Speaker Notes'}</span>
              </button>
            </div>
          </div>
        ) : (
        <div
          className="vd-slide relative w-full max-w-5xl aspect-[16/9] rounded-3xl border border-stone-200/90 shadow-xl overflow-hidden flex flex-col justify-between p-6 sm:p-8"
          data-card={resolvedTheme.cardStyle}
          data-titlecase={resolvedTheme.titleCase}
          data-dark={resolvedTheme.isDark ? 'true' : 'false'}
          style={{ ...(themeCssVars(theme) as React.CSSProperties), background: resolvedTheme.bgGradient }}
        >
          <ThemeDecor theme={theme} />
          {/* Header Bar inside Slide: Eyebrow + Slide counter */}
          <div className="flex items-center justify-between pb-2 z-10 shrink-0">
            <input
              disabled={isReadOnly}
              type="text"
              value={slide.eyebrow}
              onChange={(e) => onUpdateSlide({ eyebrow: e.target.value })}
              className="font-serif italic text-xs tracking-wider text-amber-800 bg-transparent border-b border-transparent hover:border-amber-300 focus:border-amber-500 focus:outline-none transition-colors px-1"
              placeholder="01 / SECTION TITLE"
            />
            <span className="text-[11px] font-sans text-stone-400">
              {resolvedTheme.familyName || 'KayPoint'} • {resolvedTheme.paletteName || '16:9'}
            </span>
          </div>

          {/* LAYOUT 1: HERO FULL (Opening slide full-bleed hero with solid, readable card overlay - Rule 5 & 8) */}
          {(slide.layout === 'hero-full') && (
            <div className="relative w-full flex-1 rounded-2xl overflow-hidden border border-stone-200/90 my-auto flex items-center">
              {/* Full-bleed background visual */}
              <img
                src={currentImageUrl}
                alt={slide.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-950/60 to-transparent" />

              {/* High-contrast solid readable card overlay (Zero text overlap - Rule 8) */}
              <div className="vd-keep relative z-10 max-w-xl max-h-[94%] overflow-hidden p-5 sm:p-6 ml-6 rounded-2xl bg-stone-950/80 backdrop-blur-md border border-stone-700 shadow-2xl space-y-3">
                <textarea
                  disabled={isReadOnly}
                  rows={titleRows(slide.title, 32)}
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="font-serif text-2xl lg:text-3xl font-bold tracking-tight text-white bg-transparent resize-none border-b border-transparent hover:border-stone-500 focus:border-amber-400 focus:outline-none leading-tight w-full"
                  placeholder="Hero Opening Headline"
                />
                <input
                  disabled={isReadOnly}
                  type="text"
                  value={slide.subtitle}
                  onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                  className="text-xs sm:text-sm text-stone-300 font-sans bg-transparent border-b border-transparent hover:border-stone-500 focus:border-amber-400 focus:outline-none w-full"
                  placeholder="Executive thesis or subtitle..."
                />
                <p className="text-xs text-stone-300 leading-relaxed font-sans line-clamp-3">
                  {slide.content}
                </p>

                {/* Key Metrics row */}
                {slide.metrics && slide.metrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-700">
                    {slide.metrics.slice(0, 2).map((m, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800">
                        <div className="text-[10px] font-mono text-stone-400 uppercase">{m.label}</div>
                        <div className="text-lg font-serif font-bold text-amber-400">{m.value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* LAYOUT 2: HERO SPLIT & EDITORIAL SPLIT (Story Left, Visual Right - Rule 5) */}
          {(slide.layout === 'hero-split' || slide.layout === 'editorial-split') && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 my-auto items-center flex-1">
              {/* Left Column: Typography, Narrative, Bullets (55%) */}
              <div className="md:col-span-7 flex flex-col justify-center space-y-3.5 pr-2">
                <textarea
                  disabled={isReadOnly}
                  rows={titleRows(slide.title, 32)}
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none leading-tight"
                  placeholder="Slide Headline"
                />
                <input
                  disabled={isReadOnly}
                  type="text"
                  value={slide.subtitle}
                  onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                  className="text-xs sm:text-sm text-stone-600 font-sans bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none"
                  placeholder="Slide Subtitle"
                />
                <textarea
                  disabled={isReadOnly}
                  rows={3}
                  value={slide.content}
                  onChange={(e) => onUpdateSlide({ content: e.target.value })}
                  className="text-xs text-stone-600 leading-relaxed bg-white/90 p-3.5 rounded-2xl border border-stone-200/80 backdrop-blur-sm resize-none focus:border-amber-400 focus:outline-none shadow-xs"
                  placeholder="Thoughtful narrative description..."
                />

                {/* Bullets */}
                <div className="space-y-2 pt-0.5">
                  {slide.bulletPoints.map((b, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 p-2 rounded-xl bg-white/85 border border-stone-200/70 shadow-2xs"
                    >
                      <div className="w-2 h-2 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                      <div className="flex-1">
                        <input
                          disabled={isReadOnly}
                          type="text"
                          value={b.title}
                          onChange={(e) => {
                            const newBullets = [...slide.bulletPoints];
                            newBullets[idx].title = e.target.value;
                            onUpdateSlide({ bulletPoints: newBullets });
                          }}
                          className="text-xs font-semibold text-stone-800 bg-transparent w-full focus:outline-none"
                        />
                        <input
                          disabled={isReadOnly}
                          type="text"
                          value={b.desc}
                          onChange={(e) => {
                            const newBullets = [...slide.bulletPoints];
                            newBullets[idx].desc = e.target.value;
                            onUpdateSlide({ bulletPoints: newBullets });
                          }}
                          className="text-[11px] text-stone-500 bg-transparent w-full focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Dedicated Visual Frame + Metric Badges (45%) */}
              <div className="md:col-span-5 flex flex-col justify-between space-y-3 h-full max-h-[360px]">
                {renderVisualStage('flex-1 min-h-[220px]')}

                {/* Compact Metrics Row neatly placed below visual */}
                <div className="grid grid-cols-2 gap-2.5 shrink-0">
                  {slide.metrics.slice(0, 2).map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white/95 border border-stone-200/90 shadow-sm"
                    >
                      <div className="text-[10px] font-sans font-medium text-stone-400 uppercase tracking-wider truncate">
                        {m.label}
                      </div>
                      <div className="text-lg font-bold text-stone-900 font-serif mt-0.5">
                        {m.value}
                      </div>
                      <div className="text-[10px] text-amber-700 font-medium flex items-center gap-1 mt-0.5">
                        <TrendingUp className="w-3 h-3" /> {m.change || m.trend}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LAYOUT 3: CHART METRIC (Data & Charts layout - Rule 5) */}
          {(slide.layout === 'chart-metric' || slide.layout === 'metric-trio') && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 my-auto items-center flex-1">
              <div className="md:col-span-5 flex flex-col justify-between space-y-3 h-full max-h-[350px]">
                <div>
                  <textarea
                    disabled={isReadOnly}
                    rows={titleRows(slide.title, 32)}
                    value={slide.title}
                    onChange={(e) => onUpdateSlide({ title: e.target.value })}
                    className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full leading-tight"
                  />
                  <input
                    disabled={isReadOnly}
                    type="text"
                    value={slide.subtitle}
                    onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                    className="text-xs sm:text-sm text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full mt-1"
                  />
                </div>
                {renderVisualStage('flex-1 min-h-[190px]')}
              </div>

              {/* Right: 3 Clean Metric Slabs */}
              <div className="md:col-span-7 grid grid-cols-1 gap-3">
                {slide.metrics.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white/95 border border-stone-200/90 shadow-sm flex items-center justify-between"
                  >
                    <div>
                      <input
                        disabled={isReadOnly}
                        type="text"
                        value={m.label}
                        onChange={(e) => {
                          const newMetrics = [...slide.metrics];
                          newMetrics[idx].label = e.target.value;
                          onUpdateSlide({ metrics: newMetrics });
                        }}
                        className="text-xs font-sans font-medium uppercase tracking-wider text-stone-500 bg-transparent focus:outline-none block"
                      />
                      <input
                        disabled={isReadOnly}
                        type="text"
                        value={m.value}
                        onChange={(e) => {
                          const newMetrics = [...slide.metrics];
                          newMetrics[idx].value = e.target.value;
                          onUpdateSlide({ metrics: newMetrics });
                        }}
                        className="font-serif text-3xl font-bold text-stone-900 tracking-tight bg-transparent focus:outline-none mt-0.5"
                      />
                    </div>
                    <div className="text-right">
                      <span className={`px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold font-mono ${m.change ? '' : 'hidden'}`}>
                        {m.change}
                      </span>
                      <input
                        disabled={isReadOnly}
                        type="text"
                        value={m.trend || ''}
                        onChange={(e) => {
                          const newMetrics = [...slide.metrics];
                          newMetrics[idx].trend = e.target.value;
                          onUpdateSlide({ metrics: newMetrics });
                        }}
                        className="text-[11px] text-stone-500 bg-transparent focus:outline-none block text-right mt-1"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LAYOUT 4: THREE PILLARS / SUPPORTING ASIDE (Rule 5) */}
          {(slide.layout === 'three-pillars' || slide.layout === 'supporting-aside') && (
            <div className="flex flex-col justify-between my-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-8">
                  <textarea
                    disabled={isReadOnly}
                    rows={titleRows(slide.title, 32)}
                    value={slide.title}
                    onChange={(e) => onUpdateSlide({ title: e.target.value })}
                    className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full"
                    placeholder="Three Guiding Pillars"
                  />
                  <input
                    disabled={isReadOnly}
                    type="text"
                    value={slide.subtitle}
                    onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                    className="text-xs sm:text-sm text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full mt-1"
                  />
                </div>

                <div className="md:col-span-4 h-24">
                  {renderVisualStage('h-24')}
                </div>
              </div>

              {/* 3 Non-Overlapping Solid Frosted Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {slide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white/95 border border-stone-200/90 shadow-sm flex flex-col justify-between space-y-2 hover:border-amber-300 transition-all"
                  >
                    <div>
                      <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800 font-serif text-xs font-bold mb-2">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <input
                        disabled={isReadOnly}
                        type="text"
                        value={b.title}
                        onChange={(e) => {
                          const newBullets = [...slide.bulletPoints];
                          newBullets[idx].title = e.target.value;
                          onUpdateSlide({ bulletPoints: newBullets });
                        }}
                        className="font-serif text-sm font-semibold text-stone-900 bg-transparent w-full focus:outline-none"
                      />
                      <textarea
                        disabled={isReadOnly}
                        rows={3}
                        value={b.desc}
                        onChange={(e) => {
                          const newBullets = [...slide.bulletPoints];
                          newBullets[idx].desc = e.target.value;
                          onUpdateSlide({ bulletPoints: newBullets });
                        }}
                        className="text-xs text-stone-600 leading-relaxed bg-transparent resize-none w-full focus:outline-none mt-1.5"
                      />
                    </div>
                    {b.tag && (
                      <div className="pt-2 border-t border-stone-100 text-[10px] font-sans uppercase tracking-wider text-stone-400">
                        {b.tag}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LAYOUT 5: TIMELINE / MILESTONES */}
          {slide.layout === 'timeline-milestone' && (
            <div className="flex flex-col justify-between my-auto space-y-4 flex-1">
              <div className="flex items-center justify-between gap-4">
                <div className="max-w-xl">
                  <textarea
                    disabled={isReadOnly}
                    rows={titleRows(slide.title, 32)}
                    value={slide.title}
                    onChange={(e) => onUpdateSlide({ title: e.target.value })}
                    className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full"
                  />
                  <input
                    disabled={isReadOnly}
                    type="text"
                    value={slide.subtitle}
                    onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                    className="text-xs sm:text-sm text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full mt-1"
                  />
                </div>

                {slide.bulletPoints.length <= 4 && (
                  <div className="w-56 h-20 shrink-0">
                    {renderVisualStage('h-20')}
                  </div>
                )}
              </div>

              <div className={`grid grid-cols-1 ${slide.bulletPoints.length > 4 ? 'md:grid-cols-3' : COLS[Math.max(1, slide.bulletPoints.length)]} gap-3`}>
                {slide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-white/95 border border-stone-200/90 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 mb-2">
                        <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center justify-center font-mono">
                          {idx + 1}
                        </span>
                        <input
                          disabled={isReadOnly}
                          type="text"
                          value={b.tag || ''}
                          placeholder={`Step ${idx + 1}`}
                          onChange={(e) => updateBullet(idx, { tag: e.target.value })}
                          className="text-[10px] font-mono text-stone-400 uppercase bg-transparent focus:outline-none w-full"
                        />
                      </div>
                      <input
                        disabled={isReadOnly}
                        type="text"
                        value={b.title}
                        onChange={(e) => {
                          const newBullets = [...slide.bulletPoints];
                          newBullets[idx].title = e.target.value;
                          onUpdateSlide({ bulletPoints: newBullets });
                        }}
                        className="font-semibold text-xs text-stone-800 bg-transparent w-full focus:outline-none"
                      />
                      <textarea
                        disabled={isReadOnly}
                        rows={3}
                        value={b.desc}
                        onChange={(e) => {
                          const newBullets = [...slide.bulletPoints];
                          newBullets[idx].desc = e.target.value;
                          onUpdateSlide({ bulletPoints: newBullets });
                        }}
                        className="text-[11px] text-stone-500 leading-relaxed bg-transparent resize-none w-full focus:outline-none mt-1"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LAYOUT 6: QUOTE SPOTLIGHT */}
          {slide.layout === 'quote-spotlight' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 my-auto items-center flex-1">
              <div className="md:col-span-8 p-6 sm:p-8 rounded-3xl bg-white/95 border border-stone-200 shadow-sm">
                <Quote className="w-8 h-8 text-amber-600/60 mb-3" />
                <textarea
                  disabled={isReadOnly}
                  rows={3}
                  value={slide.quote.text}
                  onChange={(e) =>
                    onUpdateSlide({
                      quote: { ...slide.quote, text: e.target.value },
                    })
                  }
                  className="font-serif italic text-xl sm:text-2xl text-stone-800 leading-relaxed bg-transparent resize-none w-full focus:outline-none"
                  placeholder="Enter executive quote..."
                />
                <div className="mt-4 pt-3 border-t border-stone-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center font-serif font-bold text-amber-800 text-xs">
                    {(slide.quote.author || 'L').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <input
                      disabled={isReadOnly}
                      type="text"
                      value={slide.quote.author}
                      onChange={(e) =>
                        onUpdateSlide({
                          quote: { ...slide.quote, author: e.target.value },
                        })
                      }
                      className="text-xs font-semibold text-stone-900 bg-transparent focus:outline-none block"
                    />
                    <input
                      disabled={isReadOnly}
                      type="text"
                      value={slide.quote.role}
                      onChange={(e) =>
                        onUpdateSlide({
                          quote: { ...slide.quote, role: e.target.value },
                        })
                      }
                      className="text-[11px] text-stone-500 bg-transparent block focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 h-full">
                {renderVisualStage('h-full min-h-[260px]')}
              </div>
            </div>
          )}

          {/* LAYOUT 8: COMPARISON (two columns, same criteria) */}
          {slide.layout === 'comparison' && (
            <div className="flex flex-col my-auto space-y-4 flex-1 justify-center">
              <div>
                <textarea
                  disabled={isReadOnly}
                  rows={titleRows(slide.title, 32)}
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full"
                />
                <input
                  disabled={isReadOnly}
                  type="text"
                  value={slide.subtitle}
                  onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                  className="text-xs sm:text-sm text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full mt-1"
                />
              </div>
              <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4">
                {columns.slice(0, 2).map((c, ci) => (
                  <div
                    key={ci}
                    className={`p-4 rounded-2xl border shadow-sm ${ci === 0 ? 'bg-white/95 border-stone-200/90' : 'bg-amber-50 border-amber-300'}`}
                  >
                    <input
                      disabled={isReadOnly}
                      type="text"
                      value={c.heading}
                      onChange={(e) => updateColumn(ci, { heading: e.target.value })}
                      className="font-serif text-lg font-bold text-stone-900 bg-transparent w-full focus:outline-none border-b border-stone-200 pb-1.5 mb-2"
                    />
                    <ul className="space-y-1.5">
                      {c.points.map((pt, pi) => (
                        <li key={pi} className="flex items-start gap-2 text-xs text-stone-700 leading-relaxed">
                          <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${ci === 0 ? 'bg-stone-400' : 'bg-amber-500'}`} />
                          <input
                            disabled={isReadOnly}
                            type="text"
                            value={pt}
                            onChange={(e) => updateColumn(ci, { points: c.points.map((x, xi) => (xi === pi ? e.target.value : x)) })}
                            className="bg-transparent w-full focus:outline-none"
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-amber-600 text-white items-center justify-center text-[10px] font-bold shadow-md">
                  VS
                </div>
              </div>
              {slide.content && (
                <textarea
                  disabled={isReadOnly}
                  rows={1}
                  value={slide.content}
                  onChange={(e) => onUpdateSlide({ content: e.target.value })}
                  className="text-sm font-medium text-stone-800 text-center bg-transparent resize-none w-full focus:outline-none"
                />
              )}
            </div>
          )}

          {/* LAYOUT 9: GRID CARDS (SWOT, agenda, features, team, FAQ) */}
          {slide.layout === 'grid-cards' && (
            <div className="flex flex-col my-auto space-y-3 flex-1 justify-center">
              <div>
                <textarea
                  disabled={isReadOnly}
                  rows={titleRows(slide.title, 32)}
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 bg-transparent resize-none border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full"
                />
                {slide.subtitle && (
                  <input
                    disabled={isReadOnly}
                    type="text"
                    value={slide.subtitle}
                    onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                    className="text-xs sm:text-sm text-stone-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none w-full mt-1"
                  />
                )}
              </div>
              <div className={`grid grid-cols-1 ${GRID_COLS[Math.min(6, Math.max(1, slide.bulletPoints.length))]} gap-3`}>
                {slide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl border shadow-sm ${idx % 3 === 0 ? 'bg-amber-50 border-amber-300' : 'bg-white/95 border-stone-200/90'}`}
                  >
                    <input
                      disabled={isReadOnly}
                      type="text"
                      value={b.tag || ''}
                      placeholder={String(idx + 1).padStart(2, '0')}
                      onChange={(e) => updateBullet(idx, { tag: e.target.value })}
                      className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-700 bg-transparent focus:outline-none w-full"
                    />
                    <input
                      disabled={isReadOnly}
                      type="text"
                      value={b.title}
                      onChange={(e) => updateBullet(idx, { title: e.target.value })}
                      className="font-serif text-sm font-semibold text-stone-900 bg-transparent w-full focus:outline-none mt-1"
                    />
                    <textarea
                      disabled={isReadOnly}
                      rows={2}
                      value={b.desc}
                      onChange={(e) => updateBullet(idx, { desc: e.target.value })}
                      className="text-[11px] text-stone-600 leading-relaxed bg-transparent resize-none w-full focus:outline-none mt-1"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LAYOUT 10: BIG STATEMENT (one line, huge) */}
          {slide.layout === 'big-statement' && (
            <div className="flex flex-col my-auto flex-1 justify-center px-2 sm:px-8">
              <div className="w-16 h-1.5 rounded-full bg-amber-600 mb-5" />
              <textarea
                disabled={isReadOnly}
                rows={3}
                value={slide.content || slide.title}
                onChange={(e) => onUpdateSlide({ content: e.target.value })}
                className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-stone-900 bg-transparent resize-none w-full focus:outline-none"
              />
              <input
                disabled={isReadOnly}
                type="text"
                value={slide.subtitle}
                placeholder="Supporting line"
                onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                className="text-sm sm:text-base text-stone-600 bg-transparent focus:outline-none w-full mt-4"
              />
              <input
                disabled={isReadOnly}
                type="text"
                value={slide.title}
                onChange={(e) => onUpdateSlide({ title: e.target.value })}
                className="text-[11px] font-mono uppercase tracking-widest text-stone-400 bg-transparent focus:outline-none w-full mt-6"
              />
            </div>
          )}

          {/* LAYOUT 7: SHOWCASE FULLSTAGE */}
          {slide.layout === 'showcase-fullscreen' && (
            <div className="relative w-full h-full flex flex-col justify-between flex-1">
              {renderVisualStage('w-full h-full')}

              <div className="absolute top-4 left-4 max-w-sm bg-white/95 p-4 rounded-2xl border border-stone-200 shadow-md pointer-events-auto z-20">
                <textarea
                  disabled={isReadOnly}
                  rows={titleRows(slide.title, 32)}
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="font-serif text-xl font-bold text-stone-900 bg-transparent resize-none focus:outline-none w-full"
                />
                <input
                  disabled={isReadOnly}
                  type="text"
                  value={slide.subtitle}
                  onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                  className="text-xs text-stone-600 bg-transparent focus:outline-none w-full mt-0.5"
                />
              </div>
            </div>
          )}

          {/* Slide Footer: Transition & Speaker Notes Trigger */}
          <div className="flex items-center justify-between text-xs text-stone-500 pt-2 border-t border-stone-200/60 z-10 shrink-0">
            <div className="flex items-center gap-2">
              {slide.presenter && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold" title="Group mode: who presents this slide">
                  🎤 {slide.presenter}
                </span>
              )}
              <span className="text-[11px] font-sans text-stone-500">Transition:</span>
              <select
                disabled={isReadOnly}
                value={slide.transition}
                onChange={(e) => onUpdateSlide({ transition: e.target.value as any })}
                className="bg-white/80 border border-stone-200 text-xs text-stone-700 rounded-lg px-2 py-0.5 focus:outline-none shadow-2xs"
              >
                <option value="glass-fade">Soft Glass Fade</option>
                <option value="depth-zoom">Gentle Depth Zoom</option>
                <option value="parallax-orbit">Parallax Orbit</option>
                <option value="cube-flip">Cube Turn</option>
                <option value="isometric-reveal">Isometric Reveal</option>
              </select>
            </div>

            <button
              onClick={() => setIsEditingNotes(!isEditingNotes)}
              className="text-xs text-stone-600 hover:text-stone-900 flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-stone-200/80 backdrop-blur-sm transition-colors shadow-2xs"
            >
              <Edit3 className="w-3 h-3 text-amber-600" />
              <span>{isEditingNotes ? 'Hide Notes' : 'Speaker Notes'}</span>
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Speaker Notes Expandable Drawer */}
      {isEditingNotes && (
        <div className="border-t border-stone-200 bg-white/95 backdrop-blur-xl p-4 flex flex-col space-y-2 z-20 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-sans font-medium text-stone-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" /> Presenter Talking Points:
            </span>
            <span className="text-[11px] text-stone-400">Visible only to presenter in Presentation Mode</span>
          </div>
          <textarea
            disabled={isReadOnly}
            rows={3}
            value={slide.speakerNotes}
            onChange={(e) => onUpdateSlide({ speakerNotes: e.target.value })}
            className="w-full bg-[#fdfbf7] border border-stone-300 rounded-xl p-3 text-xs text-stone-800 leading-relaxed focus:outline-none focus:border-amber-400"
            placeholder="Enter thoughtful speaking notes, cues, and storytelling prompts..."
          />
        </div>
      )}

      {/* Alternative Stock Photo Picker Modal (Rules 2, 3, 4, 7) */}
      {showPhotoPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl bg-[#fdfbf7] border border-stone-200 rounded-3xl shadow-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="font-serif font-bold text-base text-stone-900">
                  Select Visual for Slide: "{slide.title}"
                </h3>
                <p className="text-xs text-stone-500">
                  Curated landscape photography matching: <strong className="text-stone-700">{slide.visualSubject || slide.title}</strong>
                </p>
              </div>
              <button
                onClick={() => setShowPhotoPicker(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-full hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            {/* Live web photo search (Pexels / Unsplash / Openverse / Wikimedia via the server) */}
            <div className="p-3 bg-stone-100/80 rounded-2xl border border-stone-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-stone-700">
                <span className="flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-amber-600" />
                  Search stock photos online
                </span>
                <span className="text-[10px] text-stone-400">Free-to-use photos with credit</span>
              </div>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  runWebSearch(customSearchQuery);
                }}
              >
                <input
                  type="text"
                  value={customSearchQuery}
                  onChange={(e) => setCustomSearchQuery(e.target.value)}
                  placeholder="e.g. team meeting in modern office"
                  className="flex-1 bg-white border border-stone-300 rounded-xl px-3 py-1.5 text-xs text-stone-800 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={isSearchingWeb}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-medium transition-all shadow-xs disabled:opacity-50"
                >
                  {isSearchingWeb ? 'Searching...' : 'Search'}
                </button>
              </form>

              {webSearchError && <p className="text-[11px] text-red-700">{webSearchError}</p>}

              {isSearchingWeb && webResults.length === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="aspect-[16/9] rounded-xl bg-stone-200 animate-pulse" />
                  ))}
                </div>
              )}

              {webResults.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {webResults.map((photo) => (
                    <button
                      key={photo.url}
                      onClick={() => {
                        onUpdateSlide({
                          imageUrl: photo.url,
                          imageCaption: photo.alt,
                          imageKeyword: photo.alt,
                          imageCredit: photo.credit,
                          imageSource: photo.source,
                          imageLink: photo.link,
                          imageSearchQuery: customSearchQuery,
                          visualMode: 'stock-image',
                        });
                        setShowPhotoPicker(false);
                      }}
                      className={`group relative aspect-[16/9] rounded-xl overflow-hidden border transition-all text-left ${
                        currentImageUrl === photo.url ? 'border-amber-500 ring-2 ring-amber-300' : 'border-stone-200 hover:border-amber-300'
                      }`}
                    >
                      <img src={photo.thumb || photo.url} alt={photo.alt} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-stone-900/90 to-transparent">
                        <p className="text-[9px] text-white font-sans truncate">
                          {photo.credit ? `${photo.credit} · ` : ''}{photo.source}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Custom URL Input */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-stone-600">
                Or paste custom Image URL:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={slide.imageUrl || ''}
                  onChange={(e) => onUpdateSlide({ imageUrl: e.target.value, visualMode: 'stock-image' })}
                  className="flex-1 bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs text-stone-800 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Curated Categorized Gallery (built-in library, works offline) */}
            <div className="space-y-4 pt-2">
              <div className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Built-in photo library</div>
              {Object.entries(CURATED_STOCK_PHOTOS).map(([category, photos]) => (
                <div key={category} className="space-y-2">
                  <span className="text-xs font-serif font-bold text-stone-800 capitalize tracking-wide">
                    {category.replace('_', ' ')}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {photos.map((photo, pIdx) => (
                      <button
                        key={pIdx}
                        onClick={() => {
                          onUpdateSlide({
                            imageUrl: photo.url,
                            imageCaption: photo.caption,
                            imageKeyword: photo.alt,
                            imageCredit: 'Unsplash',
                            imageSource: 'Unsplash',
                            visualMode: 'stock-image',
                          });
                          setShowPhotoPicker(false);
                        }}
                        className={`group relative aspect-[16/9] rounded-xl overflow-hidden border transition-all text-left ${
                          currentImageUrl === photo.url
                            ? 'border-amber-500 ring-2 ring-amber-300'
                            : 'border-stone-200 hover:border-amber-300'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={photo.alt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-stone-900/90 to-transparent">
                          <p className="text-[9px] text-white font-sans truncate">
                            {photo.caption || photo.alt}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
