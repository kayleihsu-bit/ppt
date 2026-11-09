import React, { useMemo, useState } from 'react';
import { X, Search, Check, Palette, Wand2 } from 'lucide-react';
import { ThemeConfig } from '../types/presentation';
import { THEME_FAMILIES, THEME_LIST, getResolved, rgba, AUTO_THEME_ID } from '../data/themes';

interface ThemePickerProps {
  isOpen: boolean;
  selectedId: string;
  onSelect: (themeId: string) => void;
  onClose: () => void;
  /** Show the "Match my topic" option (prompt screen) */
  allowAuto?: boolean;
  /** Topic-matched theme designed for the current deck (studio) */
  customTheme?: ThemeConfig | null;
}

/** Tile shown for the "Match my topic" automatic theme. */
export const AutoThemeTile: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`relative w-full aspect-[16/9] overflow-hidden rounded-lg flex items-center justify-center ${className}`}
    style={{ background: 'linear-gradient(135deg, #0b4f8a 0%, #1ca3c7 25%, #14532d 50%, #a3e635 70%, #f59e0b 85%, #9f1239 100%)' }}
  >
    <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/90 text-[10px] font-semibold text-stone-800 shadow-sm">
      <Wand2 className="w-3 h-3" /> Auto
    </div>
  </div>
);

/** Small 16:9 preview that shows the theme's colours, fonts and card style. */
export const ThemePreview: React.FC<{ theme: ThemeConfig; className?: string }> = ({ theme, className = '' }) => {
  const t = getResolved(theme);
  const card: React.CSSProperties = {
    background: t.cardStyle === 'outline' ? 'transparent' : t.surfaceBg,
    border: `1px solid ${t.cardBorder}`,
    borderRadius: `calc(${t.radius} * 0.5)`,
    boxShadow: t.cardStyle === 'shadow' ? '0 4px 10px -4px rgba(0,0,0,0.3)' : 'none',
  };
  const decorBar =
    t.decor === 'top-bar' ? (
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: t.accent }} />
    ) : t.decor === 'side-stripe' ? (
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 5, background: t.accent }} />
    ) : t.decor === 'grid' ? (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${rgba(t.accent, 0.12)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(t.accent, 0.12)} 1px, transparent 1px)`,
          backgroundSize: '10px 10px',
        }}
      />
    ) : t.decor === 'circles' ? (
      <div style={{ position: 'absolute', top: -14, right: -10, width: 46, height: 46, borderRadius: '50%', background: rgba(t.accent, 0.25) }} />
    ) : t.decor === 'frame' ? (
      <div style={{ position: 'absolute', inset: 4, border: `1px solid ${rgba(t.accent, 0.6)}`, borderRadius: 3 }} />
    ) : t.decor === 'glow-dots' || t.decor === 'corner-blob' ? (
      <div style={{ position: 'absolute', top: -20, right: -20, width: 80, height: 70, background: `radial-gradient(circle, ${rgba(t.accent, 0.35)} 0%, transparent 70%)` }} />
    ) : t.decor === 'top-rule' ? (
      <div style={{ position: 'absolute', top: 5, left: 6, right: 6, height: 1.5, background: t.accent }} />
    ) : null;

  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden ${className}`}
      style={{ background: t.bgGradient, borderRadius: `calc(${t.frameRadius} * 0.5)`, border: `1px solid ${rgba(t.textColor, 0.12)}` }}
    >
      {decorBar}
      <div className="absolute inset-0 p-2.5 flex gap-2">
        <div className="flex-1 flex flex-col justify-center gap-1 min-w-0">
          <div style={{ width: 18, height: 2, background: t.accent, borderRadius: 2 }} />
          <div
            className="truncate leading-none"
            style={{
              color: t.textColor,
              fontFamily: t.headingFont,
              fontWeight: t.headingWeight,
              fontSize: 13,
              textTransform: t.titleCase === 'upper' ? 'uppercase' : 'none',
            }}
          >
            Headline
          </div>
          <div style={{ height: 3, width: '80%', background: rgba(t.muted, 0.6), borderRadius: 2 }} />
          <div style={{ height: 3, width: '60%', background: rgba(t.muted, 0.45), borderRadius: 2 }} />
          <div className="flex gap-1 mt-1">
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ ...card, flex: 1, height: 12 }} />
            ))}
          </div>
        </div>
        <div style={{ ...card, width: '38%', background: `linear-gradient(135deg, ${rgba(t.accent, 0.55)}, ${rgba(t.accent, 0.2)})` }} />
      </div>
    </div>
  );
};

export const ThemePicker: React.FC<ThemePickerProps> = ({ isOpen, selectedId, onSelect, onClose, allowAuto = false, customTheme = null }) => {
  const [family, setFamily] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'all' | 'light' | 'dark'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return THEME_LIST.filter((t) => {
      if (family !== 'all' && t.family !== family) return false;
      if (mode === 'light' && t.isDark) return false;
      if (mode === 'dark' && !t.isDark) return false;
      if (!q) return true;
      return `${t.name} ${t.familyName} ${t.paletteName}`.toLowerCase().includes(q);
    });
  }, [family, query, mode]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-stone-900/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-6xl max-h-[90vh] bg-[#fdfbf7] border border-stone-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-stone-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-stone-900 leading-tight">Choose a Theme</h3>
                <p className="text-xs text-stone-500">
                  {THEME_LIST.length} themes · {THEME_FAMILIES.length} layout styles × 10 colour palettes
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-stone-100 text-stone-500" title="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-stone-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search themes (e.g. navy, dark, editorial)"
                className="flex-1 text-sm bg-transparent focus:outline-none text-stone-800"
              />
            </div>
            <div className="flex items-center gap-1 bg-stone-100 rounded-xl p-1">
              {(['all', 'light', 'dark'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${mode === m ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setFamily('all')}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${family === 'all' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
            >
              All styles
            </button>
            {THEME_FAMILIES.map((f) => (
              <button
                key={f.id}
                onClick={() => setFamily(f.id)}
                title={f.description}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${family === f.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
              >
                {f.name}
              </button>
            ))}
          </div>
          {family !== 'all' && (
            <p className="text-xs text-stone-500">{THEME_FAMILIES.find((f) => f.id === family)?.description}</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {(allowAuto || customTheme) && family === 'all' && !query && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {allowAuto && (
                <button
                  onClick={() => {
                    onSelect(AUTO_THEME_ID);
                    onClose();
                  }}
                  className={`flex items-center gap-3 text-left rounded-2xl p-2 border-2 transition-all ${selectedId === AUTO_THEME_ID ? 'border-amber-500 bg-amber-50' : 'border-stone-200 hover:border-stone-300 bg-white'}`}
                >
                  <div className="w-28 shrink-0">
                    <AutoThemeTile />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-stone-900">Match my topic (recommended)</div>
                    <div className="text-xs text-stone-500">
                      Colours, fonts, layout style and background icons are designed from your prompt: ocean → blues, forest → greens. Colours you name in the prompt always win.
                    </div>
                  </div>
                </button>
              )}
              {customTheme && (
                <button
                  onClick={() => {
                    onSelect(customTheme.id);
                    onClose();
                  }}
                  className={`flex items-center gap-3 text-left rounded-2xl p-2 border-2 transition-all ${selectedId === customTheme.id ? 'border-amber-500 bg-amber-50' : 'border-stone-200 hover:border-stone-300 bg-white'}`}
                >
                  <div className="w-28 shrink-0">
                    <ThemePreview theme={customTheme} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-stone-900">Your topic theme: {customTheme.paletteName}</div>
                    <div className="text-xs text-stone-500">Designed for this deck's topic · {customTheme.familyName}</div>
                  </div>
                </button>
              )}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="text-center text-sm text-stone-500 py-12">No themes match your search.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filtered.map((t) => {
                const selected = t.id === selectedId;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      onSelect(t.id);
                      onClose();
                    }}
                    className={`text-left rounded-2xl p-1.5 transition-all border-2 ${selected ? 'border-amber-500 bg-amber-50' : 'border-transparent hover:border-stone-300 hover:bg-white'}`}
                  >
                    <ThemePreview theme={t} />
                    <div className="flex items-start justify-between gap-1 px-1 pt-1.5">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-800 truncate">{t.paletteName}</div>
                        <div className="text-[10px] text-stone-500 truncate">{t.familyName}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-amber-600 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
