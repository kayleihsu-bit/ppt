import React, { useState, useEffect, useRef } from 'react';
import { PresentationDeck, ThemeConfig } from '../types/presentation';
import { ThreeCanvas } from './ThreeCanvas';
import { ThemeDecor } from './ThemeDecor';
import { MetricChart } from './MetricChart';
import { TalkTimer, PresenterTab } from './SlideExtras';
import { presenterList, presenterColor, memberSlides, stepSlide } from '../utils/group';
import { PracticeCoach } from './PracticeCoach';
import { SourcesSlide } from './SourcesSlide';
import { EconSlide } from './EconSlide';
import { themeCssVars, getResolved } from '../data/themes';
import { getStockImageForSlide } from '../utils/stockImages';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MousePointer,
  Grid,
  TrendingUp,
  Quote,
  Image as ImageIcon,
  Box,
} from 'lucide-react';

interface PresentationModeProps {
  deck: PresentationDeck;
  theme: ThemeConfig;
  initialSlideIndex?: number;
  onExit: () => void;
}

export const PresentationMode: React.FC<PresentationModeProps> = ({
  deck,
  theme,
  initialSlideIndex = 0,
  onExit,
}) => {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(initialSlideIndex);
  // "Practise my part only": skip the other members' slides
  const [solo, setSolo] = useState<string | null>(null);
  const members = presenterList(deck.slides, deck.presenters);
  const soloRef = useRef<string | null>(null);
  soloRef.current = solo;
  const step = (dir: 1 | -1) => setCurrentSlideIndex((prev) => stepSlide(deck.slides, prev, dir, soloRef.current));
  const [showNotes, setShowNotes] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [laserActive, setLaserActive] = useState(false);
  const [laserPos, setLaserPos] = useState({ x: 0, y: 0 });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [slideVisualModes, setSlideVisualModes] = useState<Record<string, 'stock-image' | '3d-model' | 'data-diagram'>>({});

  const containerRef = useRef<HTMLDivElement>(null);

  const currentSlide = deck.slides[currentSlideIndex] || deck.slides[0];
  const designSystem = deck.designSystem;

  // Presentation Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format Elapsed Time MM:SS
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'Escape') {
        onExit();
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((prev) => !prev);
      } else if (e.key.toLowerCase() === 'l') {
        setLaserActive((prev) => !prev);
      } else if (e.key.toLowerCase() === 'g') {
        setShowGrid((prev) => !prev);
      } else if (e.key.toLowerCase() === 'v') {
        // Toggle visual mode
        setSlideVisualModes((prev) => {
          const currentMode = prev[currentSlide.id] || currentSlide.visualMode || 'stock-image';
          const nextMode = currentMode === 'stock-image' ? '3d-model' : currentMode === '3d-model' ? 'data-diagram' : 'stock-image';
          return {
            ...prev,
            [currentSlide.id]: nextMode,
          };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deck.slides.length, onExit, currentSlide.id, currentSlide.visualMode]);

  // Laser Pointer Track
  const handleMouseMove = (e: React.MouseEvent) => {
    if (laserActive) {
      setLaserPos({ x: e.clientX, y: e.clientY });
    }
  };

  // Stock image resolution
  const resolvedStock = getStockImageForSlide(
    currentSlide.title,
    currentSlide.eyebrow,
    currentSlide.subtitle || currentSlide.content,
    currentSlideIndex,
    currentSlide.imageUrl,
    currentSlide.imageSearchQuery,
    currentSlide.visualSubject
  );
  const currentImageUrl = currentSlide.imageUrl || resolvedStock.url;
  const currentImageCaption = currentSlide.imageCaption || resolvedStock.caption;

  const currentVisualMode =
    slideVisualModes[currentSlide.id] || currentSlide.visualMode || (currentSlide.layout === 'chart-metric' ? 'data-diagram' : 'stock-image');

  // Toggle visual mode helper
  const toggleVisualMode = (mode: 'stock-image' | '3d-model' | 'data-diagram') => {
    setSlideVisualModes((prev) => ({
      ...prev,
      [currentSlide.id]: mode,
    }));
  };

  // Render SVG Data Chart for Data Mode
  // Tailwind needs literal class names, so map item counts to grid classes
  const COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-5', 6: 'md:grid-cols-6' };
  const GRID_COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-2', 5: 'md:grid-cols-3', 6: 'md:grid-cols-3' };
  const columns = currentSlide.columns && currentSlide.columns.length ? currentSlide.columns : [];

  const renderDataChart = () => <MetricChart slide={currentSlide} accent={getResolved(theme).accent} large />;

  // Dedicated Visual Frame - Strictly separated from text to avoid visual overlap
  const renderVisualStage = (className = 'h-full min-h-[340px]') => (
    <div
      className={`relative rounded-3xl overflow-hidden border border-stone-800 bg-stone-900/90 shadow-2xl flex flex-col justify-between group ${className}`}
    >
      {/* Switcher Pill */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-1 bg-stone-950/80 border border-stone-700/80 rounded-full p-1 shadow-lg backdrop-blur-md">
        <button
          onClick={() => toggleVisualMode('stock-image')}
          className={`px-3 py-1 rounded-full text-xs font-sans font-medium flex items-center gap-1.5 transition-all ${
            currentVisualMode === 'stock-image'
              ? 'bg-amber-400 text-stone-950 shadow-sm font-semibold'
              : 'text-stone-400 hover:text-stone-200'
          }`}
          title="Display relevant stock photo (V)"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Photo</span>
        </button>

        <button
          onClick={() => toggleVisualMode('data-diagram')}
          className={`px-3 py-1 rounded-full text-xs font-sans font-medium flex items-center gap-1.5 transition-all ${
            currentVisualMode === 'data-diagram'
              ? 'bg-amber-400 text-stone-950 shadow-sm font-semibold'
              : 'text-stone-400 hover:text-stone-200'
          }`}
          title="Display live data visualization (V)"
        >
          <span>Diagram</span>
        </button>

        <button
          onClick={() => toggleVisualMode('3d-model')}
          className={`px-3 py-1 rounded-full text-xs font-sans font-medium flex items-center gap-1.5 transition-all ${
            currentVisualMode === '3d-model'
              ? 'bg-amber-400 text-stone-950 shadow-sm font-semibold'
              : 'text-stone-400 hover:text-stone-200'
          }`}
          title="Display 3D interactive model (V)"
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D</span>
        </button>
      </div>

      {/* Visual content: Photo, Diagram or 3D */}
      <div className="relative w-full flex-1 overflow-hidden">
        {currentVisualMode === 'stock-image' ? (
          <div className="relative w-full h-full min-h-[300px]">
            <img
              src={currentImageUrl}
              alt={currentSlide.title}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-102"
            />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-stone-950/80 via-stone-950/30 to-transparent pointer-events-none" />
          </div>
        ) : currentVisualMode === 'data-diagram' ? (
          <div className="w-full h-full min-h-[300px] flex items-center justify-center p-3">
            {renderDataChart()}
          </div>
        ) : (
          <div className="w-full h-full min-h-[300px]">
            <ThreeCanvas
              archetype={currentSlide.threeArchetype}
              materialFinish={currentSlide.threeSettings.material}
              cameraPreset={currentSlide.threeSettings.cameraAngle}
              animationSpeed={currentSlide.threeSettings.animationSpeed}
              wireframe={currentSlide.threeSettings.wireframe}
              explodedAmount={currentSlide.threeSettings.exploded}
              compactControls={true}
            />
          </div>
        )}
      </div>

      {/* Caption footer */}
      <div className="px-5 py-3 bg-stone-950/90 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
        <span className="truncate max-w-[80%]">
          {currentSlide.visualSubject || currentImageCaption || (currentVisualMode === 'stock-image' ? 'Topic Visual' : currentVisualMode === 'data-diagram' ? 'Executive Metric Diagram' : `Archetype: ${currentSlide.threeArchetype.replace('-', ' ')}`)}
        </span>
        <span className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">
          {currentVisualMode === 'stock-image' ? '16:9 Photography' : currentVisualMode === 'data-diagram' ? 'Data Diagram' : 'Spatial Object'}
        </span>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="vd-present fixed inset-0 z-50 flex flex-col justify-between overflow-hidden select-none"
      data-titlecase={getResolved(theme).titleCase}
      style={{
        ...(themeCssVars(theme) as React.CSSProperties),
        background: getResolved(theme).bgGradient,
        color: getResolved(theme).textColor,
        isolation: 'isolate',
        cursor: laserActive ? 'none' : 'default',
      }}
    >
      <ThemeDecor theme={theme} />
      {/* Practice timer + who's presenting (group mode) */}
      {solo ? (
        <TalkTimer
          key={solo}
          minutes={deck.talkMinutes ? deck.talkMinutes / Math.max(1, members.length) : undefined}
          index={Math.max(0, memberSlides(deck.slides, solo).indexOf(currentSlideIndex))}
          total={memberSlides(deck.slides, solo).length || 1}
          presenter={solo}
        />
      ) : (
        <TalkTimer minutes={deck.talkMinutes} index={currentSlideIndex} total={deck.slides.length} presenter={currentSlide.presenter} />
      )}
      {/* Whose part this is (group mode) */}
      <PresenterTab name={currentSlide.presenter} color={presenterColor(currentSlide.presenter, members)} part={members.indexOf(currentSlide.presenter || '') + 1} parts={members.length} />
      {/* Voice-only rehearsal coach (sits above the Next button) */}
      <PracticeCoach
        slides={deck.slides}
        index={currentSlideIndex}
        talkMinutes={deck.talkMinutes}
        bottom={88}
        presenters={members}
        solo={solo}
        onSolo={(name) => {
          setSolo(name);
          const first = name ? memberSlides(deck.slides, name)[0] : undefined;
          if (first !== undefined) setCurrentSlideIndex(first);
        }}
      />
      {/* Virtual Laser Pointer Dot */}
      {laserActive && (
        <div
          className="pointer-events-none fixed z-[9999] w-4 h-4 rounded-full bg-red-500 shadow-[0_0_16px_6px_rgba(239,68,68,0.95)] transform -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
          style={{ left: laserPos.x, top: laserPos.y }}
        />
      )}

      {/* Top Floating Cinema Header HUD */}
      <div className="relative z-20 flex items-center justify-between px-8 py-5 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-lg tracking-wide text-white">
            {deck.title}
          </span>
          <span className="text-xs font-mono text-stone-400 border-l border-stone-700 pl-3">
            Slide {currentSlideIndex + 1} of {deck.slides.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Elapsed Timer */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-900/80 border border-stone-700 text-xs font-mono text-stone-300">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>{formatTime(elapsedSeconds)}</span>
          </div>

          {/* Toggle Laser */}
          <button
            onClick={() => setLaserActive(!laserActive)}
            className={`p-2 rounded-full border transition-all ${
              laserActive
                ? 'bg-red-500/20 border-red-500 text-red-400 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                : 'bg-stone-900/80 border-stone-700 text-stone-300 hover:text-white'
            }`}
            title="Toggle Laser Pointer (L)"
          >
            <MousePointer className="w-4 h-4" />
          </button>

          {/* Toggle Presenter Notes */}
          <button
            onClick={() => setShowNotes(!showNotes)}
            className={`p-2 rounded-full border transition-all ${
              showNotes
                ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                : 'bg-stone-900/80 border-stone-700 text-stone-300 hover:text-white'
            }`}
            title="Toggle Speaker Notes (N)"
          >
            <FileText className="w-4 h-4" />
          </button>

          {/* Toggle Slide Grid */}
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`p-2 rounded-full border transition-all ${
              showGrid
                ? 'bg-stone-700 border-stone-500 text-white'
                : 'bg-stone-900/80 border-stone-700 text-stone-300 hover:text-white'
            }`}
            title="Slide Grid Overview (G)"
          >
            <Grid className="w-4 h-4" />
          </button>

          {/* Exit Fullscreen */}
          <button
            onClick={onExit}
            className="p-2 rounded-full bg-stone-900/80 border border-stone-700 text-stone-300 hover:text-white hover:bg-stone-800 transition-all"
            title="Exit Presentation (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Slide Stage Content - Non-overlapping layout */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-8 md:px-14 py-4 overflow-y-auto">
        <div className="w-full max-w-6xl transition-all duration-500 ease-out">
          {/* ECONOMICS GRAPH */}
          {currentSlide.layout === 'econ-graph' && (
            <div className="w-full max-h-[78vh] aspect-[16/9] mx-auto rounded-3xl overflow-hidden shadow-2xl">
              <EconSlide slide={currentSlide} theme={theme} matchTheme />
            </div>
          )}

          {/* SOURCES (APA) */}
          {currentSlide.layout === 'references' && (
            <div className="w-full max-h-[78vh] aspect-[16/9] mx-auto rounded-3xl overflow-hidden shadow-2xl">
              <SourcesSlide slide={currentSlide} slides={deck.slides} brand={deck.brand} theme={theme} matchTheme />
            </div>
          )}

          {/* Eyebrow badge */}
          <div className={`font-mono text-xs uppercase tracking-widest text-amber-400 mb-3 ${currentSlide.layout === 'references' || currentSlide.layout === 'econ-graph' ? 'hidden' : ''}`}>
            {currentSlide.eyebrow || `SECTION 0${currentSlideIndex + 1}`}
          </div>

          {/* 1. HERO FULL LAYOUT (Opening slide full-bleed hero with zero text overlap) */}
          {currentSlide.layout === 'hero-full' && (
            <div className="relative w-full aspect-[16/9] max-h-[75vh] rounded-3xl overflow-hidden border border-stone-800 shadow-2xl flex items-center p-8 sm:p-12">
              <img
                src={currentImageUrl}
                alt={currentSlide.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/70 to-transparent" />
              <div className="vd-keep relative z-10 max-w-2xl p-8 rounded-3xl bg-stone-950/80 backdrop-blur-md border border-stone-800 shadow-2xl space-y-5">
                <div className="font-mono text-xs uppercase tracking-widest text-amber-400">
                  {currentSlide.eyebrow}
                </div>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight">
                  {currentSlide.title}
                </h1>
                <p className="text-base sm:text-lg text-stone-300 font-light leading-relaxed">
                  {currentSlide.subtitle}
                </p>
                <p className="text-sm text-stone-300 leading-relaxed">
                  {currentSlide.content}
                </p>
                {currentSlide.metrics && currentSlide.metrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-stone-800">
                    {currentSlide.metrics.slice(0, 2).map((m, idx) => (
                      <div key={idx} className="p-3 rounded-2xl bg-stone-900/90 border border-stone-800">
                        <div className="text-[11px] font-mono text-stone-400 uppercase">{m.label}</div>
                        <div className="text-2xl font-serif font-bold text-amber-400">{m.value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. HERO SPLIT & EDITORIAL SPLIT LAYOUT (Zero overlap: Left text column, Right visual column) */}
          {(currentSlide.layout === 'hero-split' || currentSlide.layout === 'editorial-split') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Content Column */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight">
                    {currentSlide.title}
                  </h1>
                  <p className="text-base sm:text-lg text-stone-300 font-light leading-relaxed">
                    {currentSlide.subtitle}
                  </p>
                  <p className="text-sm text-stone-300 leading-relaxed bg-stone-900/70 p-5 rounded-2xl border border-stone-800">
                    {currentSlide.content}
                  </p>
                </div>

                {/* Bullets */}
                <div className="space-y-3">
                  {currentSlide.bulletPoints.map((b, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800"
                    >
                      <div className="w-2 h-2 rounded-full bg-amber-400 mt-2 shrink-0 shadow-[0_0_8px_#fbbf24]" />
                      <div>
                        <div className="text-sm font-semibold text-stone-100">{b.title}</div>
                        <div className="text-xs text-stone-400 mt-0.5">{b.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Metrics */}
                {currentSlide.metrics && currentSlide.metrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {currentSlide.metrics.slice(0, 2).map((m, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800"
                      >
                        <div className="text-xs font-mono text-stone-400 uppercase tracking-wider">{m.label}</div>
                        <div className="text-3xl font-bold text-white font-serif mt-1">{m.value}</div>
                        <div className="text-xs text-amber-400 font-medium mt-1 flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5" /> {m.change || m.trend}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Visual Frame */}
              <div className="lg:col-span-5 flex flex-col">
                {renderVisualStage('h-full min-h-[420px]')}
              </div>
            </div>
          )}

          {/* 3. THREE PILLARS & SUPPORTING ASIDE LAYOUT */}
          {(currentSlide.layout === 'three-pillars' || currentSlide.layout === 'supporting-aside') && (
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white">
                    {currentSlide.title}
                  </h1>
                  <p className="text-base text-stone-300 mt-2">{currentSlide.subtitle}</p>
                </div>
                <div className="w-48 h-28 shrink-0 hidden md:block">
                  {renderVisualStage('h-28 min-h-[112px]')}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {currentSlide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4 shadow-xl"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 font-mono text-sm font-bold">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    {b.tag && <div className="text-[11px] font-mono uppercase tracking-widest text-stone-400">{b.tag}</div>}
                    <h3 className="font-serif text-xl font-bold text-white">{b.title}</h3>
                    <p className="text-sm text-stone-300 leading-relaxed">{b.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. METRIC TRIO & CHART METRIC LAYOUT */}
          {(currentSlide.layout === 'metric-trio' || currentSlide.layout === 'chart-metric') && (
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white">
                    {currentSlide.title}
                  </h1>
                  <p className="text-base text-stone-300 mt-2">{currentSlide.subtitle}</p>
                </div>
                <div className="w-56 h-28 shrink-0 hidden md:block">
                  {renderVisualStage('h-28 min-h-[112px]')}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {currentSlide.metrics.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-8 rounded-3xl bg-stone-900/90 border border-stone-800 flex flex-col justify-between shadow-xl"
                  >
                    <div>
                      <span className="text-xs font-mono uppercase tracking-widest text-stone-400">{m.label}</span>
                      <div className="text-5xl sm:text-6xl font-bold text-white font-serif mt-3 tracking-tight">
                        {m.value}
                      </div>
                    </div>
                    <div className="mt-6 pt-4 border-t border-stone-800 flex items-center justify-between text-xs text-stone-300">
                      <span>{m.trend}</span>
                      {m.change && (
                        <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-semibold">
                          {m.change}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. QUOTE SPOTLIGHT LAYOUT */}
          {currentSlide.layout === 'quote-spotlight' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center max-w-5xl mx-auto">
              <div className="md:col-span-8 p-10 sm:p-12 rounded-3xl bg-stone-900/90 border border-stone-800 shadow-2xl">
                <Quote className="w-12 h-12 text-amber-400/50 mb-6" />
                <blockquote className="font-serif italic text-2xl sm:text-3xl lg:text-4xl text-stone-100 leading-relaxed">
                  "{currentSlide.quote?.text || currentSlide.content}"
                </blockquote>
                <div className="mt-8 pt-6 border-t border-stone-800 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 flex items-center justify-center font-bold text-stone-950 text-base shadow-lg">
                    {(currentSlide.quote?.author || 'Leader').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-base font-bold text-white">{currentSlide.quote?.author || 'Executive Summary'}</div>
                    <div className="text-xs text-stone-400">{currentSlide.quote?.role || 'Keynote Takeaway'}</div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 h-full">
                {renderVisualStage('h-full min-h-[300px]')}
              </div>
            </div>
          )}

          {/* 5. TIMELINE MILESTONE LAYOUT */}
          {currentSlide.layout === 'timeline-milestone' && (
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white">
                    {currentSlide.title}
                  </h1>
                  <p className="text-base text-stone-300 mt-2">{currentSlide.subtitle}</p>
                </div>
                <div className="w-52 h-28 shrink-0 hidden md:block">
                  {renderVisualStage('h-28 min-h-[112px]')}
                </div>
              </div>

              <div className={`grid grid-cols-1 ${COLS[Math.min(6, Math.max(1, currentSlide.bulletPoints.length))]} gap-4`}>
                {currentSlide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-stone-900/90 border border-stone-800 shadow-xl flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="w-7 h-7 rounded-full bg-amber-400/20 border border-amber-400 text-amber-300 text-xs font-mono font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                          {b.tag || `Step ${idx + 1}`}
                        </span>
                      </div>
                      <h4 className="font-serif text-base font-semibold text-white">{b.title}</h4>
                      <p className="text-xs text-stone-300 mt-2 leading-relaxed">{b.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. COMPARISON */}
          {currentSlide.layout === 'comparison' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white">{currentSlide.title}</h1>
                {currentSlide.subtitle && <p className="text-base text-stone-300 mt-2">{currentSlide.subtitle}</p>}
              </div>
              <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6">
                {columns.slice(0, 2).map((c, ci) => (
                  <div
                    key={ci}
                    className={`p-7 rounded-3xl border shadow-xl ${ci === 0 ? 'bg-stone-900/90 border-stone-800' : 'bg-amber-400/10 border-amber-400/40'}`}
                  >
                    <h3 className="font-serif text-2xl font-bold text-white pb-3 mb-4 border-b border-stone-800">{c.heading}</h3>
                    <ul className="space-y-3">
                      {c.points.map((pt, pi) => (
                        <li key={pi} className="flex items-start gap-3 text-base text-stone-200 leading-relaxed">
                          <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${ci === 0 ? 'bg-stone-500' : 'bg-amber-400'}`} />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-amber-400 text-stone-950 items-center justify-center text-sm font-bold shadow-lg">
                  VS
                </div>
              </div>
              {currentSlide.content && <p className="text-lg text-center text-white font-medium">{currentSlide.content}</p>}
            </div>
          )}

          {/* 8. GRID CARDS */}
          {currentSlide.layout === 'grid-cards' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white">{currentSlide.title}</h1>
                {currentSlide.subtitle && <p className="text-base text-stone-300 mt-2">{currentSlide.subtitle}</p>}
              </div>
              <div className={`grid grid-cols-1 ${GRID_COLS[Math.min(6, Math.max(1, currentSlide.bulletPoints.length))]} gap-5`}>
                {currentSlide.bulletPoints.map((b, idx) => (
                  <div
                    key={idx}
                    className={`p-6 rounded-3xl border shadow-xl space-y-2 ${idx % 3 === 0 ? 'bg-amber-400/10 border-amber-400/40' : 'bg-stone-900/90 border-stone-800'}`}
                  >
                    <div className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
                      {b.tag || String(idx + 1).padStart(2, '0')}
                    </div>
                    <h3 className="font-serif text-xl font-bold text-white">{b.title}</h3>
                    <p className="text-sm text-stone-300 leading-relaxed">{b.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. BIG STATEMENT */}
          {currentSlide.layout === 'big-statement' && (
            <div className="max-w-5xl py-10">
              <div className="w-24 h-2 rounded-full bg-amber-400 mb-8" />
              <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.05] text-white tracking-tight">
                {currentSlide.content || currentSlide.title}
              </h1>
              {currentSlide.subtitle && <p className="text-xl text-stone-300 mt-8 max-w-3xl">{currentSlide.subtitle}</p>}
            </div>
          )}

          {/* 6. SHOWCASE FULLSCREEN */}
          {currentSlide.layout === 'showcase-fullscreen' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch h-[65vh]">
              <div className="lg:col-span-4 flex flex-col justify-between space-y-4">
                <div className="p-6 rounded-3xl bg-stone-900/95 border border-stone-800 shadow-2xl">
                  <h1 className="font-serif text-3xl font-bold text-white">{currentSlide.title}</h1>
                  <p className="text-sm text-stone-300 mt-2">{currentSlide.subtitle}</p>
                  <p className="text-xs text-stone-400 mt-4 leading-relaxed">{currentSlide.content}</p>
                </div>

                <div className="p-5 rounded-2xl bg-stone-900/95 border border-stone-800 shadow-2xl text-xs text-stone-300">
                  <span className="font-mono text-amber-400 uppercase text-[10px] block mb-1">
                    INTERACTIVE VISUAL STAGE
                  </span>
                  Switch freely between curated topic photography and real-time 3D models. Press <kbd className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 text-stone-200">V</kbd> to toggle.
                </div>
              </div>

              <div className="lg:col-span-8">
                {renderVisualStage('h-full min-h-[440px]')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Presenter Speaker Notes Overlay (Toggle N) */}
      {showNotes && (
        <div className="absolute top-20 right-8 z-30 w-96 p-5 rounded-3xl bg-stone-950/95 border border-amber-400/50 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-stone-800">
            <span className="text-xs font-mono font-bold text-amber-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Presenter Talking Points:
            </span>
            <button
              onClick={() => setShowNotes(false)}
              className="text-stone-400 hover:text-white text-xs"
            >
              ✕
            </button>
          </div>
          <p className="text-xs text-stone-200 mt-3 leading-relaxed">
            {currentSlide.speakerNotes || 'No notes specified for this slide.'}
          </p>
        </div>
      )}

      {/* Slide Grid Drawer Overlay (Toggle G) */}
      {showGrid && (
        <div className="absolute inset-0 z-40 bg-stone-950/95 backdrop-blur-2xl p-8 overflow-y-auto flex flex-col justify-center">
          <div className="max-w-5xl mx-auto w-full">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-serif text-xl font-bold text-white">Slide Jump Overview</h3>
              <button
                onClick={() => setShowGrid(false)}
                className="px-3 py-1 rounded-lg bg-stone-800 text-xs text-stone-300 hover:text-white"
              >
                Close (G)
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {deck.slides.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setCurrentSlideIndex(idx);
                    setShowGrid(false);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all aspect-[16/9] flex flex-col justify-between ${
                    idx === currentSlideIndex
                      ? 'bg-amber-400/20 border-amber-400 shadow-lg'
                      : 'bg-stone-900 border-stone-800 hover:border-stone-700'
                  }`}
                >
                  <span className="text-[10px] font-mono text-amber-400">0{idx + 1}</span>
                  <div className="font-serif text-xs font-bold text-white line-clamp-2">{s.title}</div>
                  <span className="text-[10px] text-stone-500 font-mono capitalize">{s.layout}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Floating Navigation Controls */}
      <div className="relative z-20 flex items-center justify-between px-8 py-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
        <button
          onClick={() => step(-1)}
          disabled={currentSlideIndex === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900/80 border border-stone-700 text-xs font-medium text-stone-300 hover:text-white disabled:opacity-30 transition-all"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        {/* Slide Progress Dot Ribbon */}
        <div className="flex items-center gap-2">
          {deck.slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlideIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === currentSlideIndex
                  ? 'w-8 bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                  : 'w-2 bg-stone-700 hover:bg-stone-500'
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>

        <button
          onClick={() =>
            step(1)
          }
          disabled={currentSlideIndex === deck.slides.length - 1}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900/80 border border-stone-700 text-xs font-medium text-stone-300 hover:text-white disabled:opacity-30 transition-all"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
