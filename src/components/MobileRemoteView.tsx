import React from 'react';
import { PresentationDeck, Slide } from '../types/presentation';
import {
  Smartphone,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  FileText,
  Layers,
  CheckCircle2,
  Share2,
} from 'lucide-react';

interface MobileRemoteViewProps {
  deck: PresentationDeck;
  currentSlideIndex: number;
  onSelectSlide: (idx: number) => void;
  onUpdateNotes: (notes: string) => void;
  onExitMobileMode: () => void;
}

export const MobileRemoteView: React.FC<MobileRemoteViewProps> = ({
  deck,
  currentSlideIndex,
  onSelectSlide,
  onUpdateNotes,
  onExitMobileMode,
}) => {
  const currentSlide: Slide = deck.slides[currentSlideIndex] || deck.slides[0];

  return (
    <div className="w-full h-full flex items-center justify-center p-4 bg-slate-950 overflow-auto">
      {/* Phone / Tablet Bezel Frame */}
      <div className="w-full max-w-sm h-[680px] bg-slate-900 border-4 border-slate-700 rounded-[44px] shadow-2xl p-4 flex flex-col justify-between overflow-hidden relative">
        {/* Dynamic Island / Top Speaker Bar */}
        <div className="w-32 h-4 bg-slate-800 rounded-full mx-auto mb-3 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-slate-600" />
        </div>

        {/* Top Header Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-1 text-emerald-400 font-mono text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Mobile Synced</span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            Slide {currentSlideIndex + 1} / {deck.slides.length}
          </span>
          <button
            onClick={onExitMobileMode}
            className="text-[10px] text-sky-400 hover:text-sky-300 font-mono underline"
          >
            Exit Remote
          </button>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto py-3 space-y-4">
          {/* Current Slide Summary Card */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-lg">
            <span className="text-[9px] font-mono uppercase tracking-wider text-sky-400">
              {currentSlide.eyebrow}
            </span>
            <h4 className="font-serif text-base font-bold text-white mt-0.5 line-clamp-2">
              {currentSlide.title}
            </h4>
            <p className="text-xs text-slate-300 mt-1 line-clamp-2">{currentSlide.subtitle}</p>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 gap-2">
            {currentSlide.metrics.slice(0, 2).map((m, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <div className="text-[9px] font-mono text-slate-400 uppercase">{m.label}</div>
                <div className="text-base font-bold text-white font-serif">{m.value}</div>
              </div>
            ))}
          </div>

          {/* Presenter Talking Points */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <FileText className="w-3 h-3 text-sky-400" /> Mobile Speaker Notes:
            </label>
            <textarea
              rows={4}
              value={currentSlide.speakerNotes}
              onChange={(e) => onUpdateNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 leading-relaxed focus:outline-none focus:border-sky-500"
              placeholder="Add cues or talking points..."
            />
          </div>

          {/* 3D Model Telemetry Badge */}
          <div className="p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/50 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>3D Model:</span>
            <span className="text-sky-300 font-bold uppercase">{currentSlide.threeArchetype}</span>
          </div>
        </div>

        {/* Tactile Big Slide Advancement Controls */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            onClick={() => onSelectSlide(Math.max(currentSlideIndex - 1, 0))}
            disabled={currentSlideIndex === 0}
            className="flex-1 py-3.5 rounded-2xl bg-slate-800 active:bg-slate-700 disabled:opacity-30 border border-slate-700 text-white font-medium text-xs flex items-center justify-center gap-1 transition-all shadow"
          >
            <ChevronLeft className="w-4 h-4" /> Prev Slide
          </button>

          <button
            onClick={() => onSelectSlide(Math.min(currentSlideIndex + 1, deck.slides.length - 1))}
            disabled={currentSlideIndex === deck.slides.length - 1}
            className="flex-1 py-3.5 rounded-2xl bg-sky-600 active:bg-sky-700 disabled:opacity-30 text-white font-bold text-xs flex items-center justify-center gap-1 transition-all shadow-lg shadow-sky-600/30"
          >
            Next Slide <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom Home Indicator Bar */}
        <div className="w-24 h-1 bg-slate-700 rounded-full mx-auto mt-2" />
      </div>
    </div>
  );
};
