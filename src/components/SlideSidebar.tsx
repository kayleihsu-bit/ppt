import React from 'react';
import { Slide, SlideLayout } from '../types/presentation';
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
}

export const SlideSidebar: React.FC<SlideSidebarProps> = ({
  slides,
  activeSlideIndex,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
}) => {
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

          return (
            <div
              key={slide.id}
              onClick={() => onSelectSlide(idx)}
              className={`group relative p-2.5 rounded-2xl border transition-all cursor-pointer ${
                isActive
                  ? 'bg-white border-amber-400 shadow-md ring-2 ring-amber-200/50'
                  : 'bg-white/70 border-stone-200/70 hover:border-stone-300 hover:bg-white'
              }`}
            >
              {/* Slide Number Badge */}
              <div className="flex items-center justify-between text-[11px] font-sans mb-1.5">
                <span
                  className={`font-serif font-bold ${
                    isActive ? 'text-amber-800' : 'text-stone-400 group-hover:text-stone-600'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span className="text-stone-400 capitalize text-[10px] truncate max-w-[100px]">
                  {slide.layout.replace('-', ' ')}
                </span>
              </div>

              {/* Thumbnail Mini Preview Card */}
              <div className="w-full aspect-[16/9] rounded-xl bg-[#fdfbf7] border border-stone-200/80 p-2 flex flex-col justify-between overflow-hidden relative shadow-2xs group-hover:border-amber-300">
                {slide.imageUrl && (
                  <div className="absolute right-0 top-0 bottom-0 w-1/3 overflow-hidden opacity-90 border-l border-stone-200/60">
                    <img
                      src={slide.imageUrl}
                      alt=""
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-stone-900/10" />
                  </div>
                )}

                <div className={`space-y-0.5 relative z-10 ${slide.imageUrl ? 'max-w-[65%]' : 'w-full'}`}>
                  <div className="text-[9px] font-serif italic text-amber-700 truncate">
                    {slide.eyebrow || '01 / SECTION'}
                  </div>
                  <div className="font-serif text-[11px] font-bold text-stone-900 line-clamp-1 leading-tight">
                    {slide.title}
                  </div>
                </div>

                <div className={`flex items-center justify-between text-[9px] text-stone-500 font-sans relative z-10 ${slide.imageUrl ? 'max-w-[65%]' : 'w-full'}`}>
                  <span className="truncate">{slide.visualMode === '3d-model' ? '3D Spatial' : 'Stock Visual'}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 ml-1" />
                </div>
              </div>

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
