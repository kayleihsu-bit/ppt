import React, { useMemo, useState } from 'react';
import { PresentationDeck, DeckStyle, DECK_STYLES } from '../types/presentation';
import { Sparkles, Wand2, Compass, Heart, Coffee, ArrowRight, AlertCircle, RefreshCw, Palette, ListChecks } from 'lucide-react';
import { ThreeCanvas } from './ThreeCanvas';
import { ThemePicker, ThemePreview } from './ThemePicker';
import { StudentTools, EMPTY_TOOLS, toolsPayload, type StudentToolsValue } from './StudentTools';
import type { MaterialFile } from '../utils/courseMaterial';
import { getTheme, THEME_LIST } from '../data/themes';
import { analyzePromptLocally, MAX_SLIDES, KIND_LABELS, slidesForMinutes } from '../utils/promptAnalysis';

interface PromptHeroProps {
  onDeckGenerated: (deck: PresentationDeck) => void;
  onExploreSample: () => void;
}

/** Tiny drawing of each style for the picker. */
const StylePreview: React.FC<{ id: DeckStyle }> = ({ id }) => {
  if (id === 'cinematic')
    return (
      <div className="relative aspect-[16/7] bg-gradient-to-br from-slate-800 via-slate-900 to-black overflow-hidden">
        <div className="absolute inset-0 opacity-60" style={{ background: 'radial-gradient(ellipse at 70% 40%, #3b82f6 0%, transparent 55%)' }} />
        <div className="absolute inset-x-0 top-[34%] text-center text-white font-bold tracking-wide" style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 18, lineHeight: 1 }}>
          MOVE THE WORLD
        </div>
        <div className="absolute bottom-1.5 left-3 right-3 flex justify-between text-[7px] text-white/80 font-mono">
          <span>12K+</span>
          <span>45+</span>
          <span>98%</span>
        </div>
      </div>
    );
  if (id === 'morph')
    return (
      <div className="relative aspect-[16/7] bg-slate-50 overflow-hidden">
        <div className="absolute left-0 top-[22%] flex flex-col gap-[3px]">
          <div className="w-2 h-4 rounded-r bg-sky-800" />
          <div className="w-1.5 h-4 rounded-r bg-sky-400" />
          <div className="w-1.5 h-4 rounded-r bg-sky-300" />
        </div>
        <div className="absolute left-[8%] right-[6%] top-[24%] bottom-[8%] rounded bg-gradient-to-r from-sky-800 to-sky-500" />
        <div className="absolute left-[13%] top-[32%] w-[24%] h-[52%] bg-white p-[2px] pb-[6px] -rotate-3 shadow">
          <div className="w-full h-full bg-gradient-to-br from-amber-200 to-sky-300" />
          <div className="absolute -right-1 -top-1 w-2 h-2 rounded-full bg-red-600" />
        </div>
        <div className="absolute left-[44%] top-[38%] text-[8px] font-extrabold text-yellow-300 leading-tight">LOREM IPSUM</div>
        <div className="absolute left-[44%] top-[55%] w-[38%] h-[3px] rounded bg-white/60" />
        <div className="absolute left-[44%] top-[64%] w-[30%] h-[3px] rounded bg-white/40" />
        <div className="absolute right-[6%] top-[6%] flex items-center">
          <div className="w-3.5 h-3.5 rounded-full bg-white ring-2 ring-sky-300 z-10" />
          <div className="h-2.5 w-10 -ml-1 rounded-r bg-sky-500" />
        </div>
      </div>
    );
  if (id === 'showcase')
    return (
      <div className="relative aspect-[16/7] bg-stone-100 overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-[38%] bg-blue-700" />
        <div className="absolute left-2.5 top-[28%] text-[10px] font-extrabold leading-[1.05] text-stone-900" style={{ fontFamily: "'Montserrat', sans-serif" }}>
          Create your
          <br />
          <span className="text-blue-700">own</span> style
        </div>
        <div className="absolute left-[48%] top-[18%] w-[22%] h-[64%] rounded bg-stone-800 shadow-lg -rotate-3" />
        <div className="absolute right-2 top-[35%] text-[8px] font-bold text-white text-right">
          #2
          <br />
          $375
        </div>
      </div>
    );
  return (
    <div className="relative aspect-[16/7] bg-[#fdfbf7] overflow-hidden p-2 flex gap-1.5">
      <div className="flex-1 space-y-1">
        <div className="h-1.5 w-3/4 rounded bg-stone-700" />
        <div className="h-1 w-full rounded bg-stone-300" />
        <div className="h-1 w-5/6 rounded bg-stone-300" />
        <div className="grid grid-cols-3 gap-1 pt-1">
          <div className="h-4 rounded bg-white border border-stone-200" />
          <div className="h-4 rounded bg-white border border-stone-200" />
          <div className="h-4 rounded bg-white border border-stone-200" />
        </div>
      </div>
      <div className="w-[35%] rounded bg-amber-200" />
    </div>
  );
};

export const PromptHero: React.FC<PromptHeroProps> = ({
  onDeckGenerated,
  onExploreSample,
}) => {
  const [topic, setTopic] = useState('');
  const [themeId, setThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem('vividdeck_last_theme') || 'cashmere';
    } catch {
      return 'cashmere';
    }
  });
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);
  // On = the AI picks colours that match the topic (ocean -> blues, forest -> greens)
  const [autoTheme, setAutoTheme] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vividdeck_auto_theme') !== 'off';
    } catch {
      return true;
    }
  });
  const [deckStyle, setDeckStyle] = useState<DeckStyle>(() => {
    try {
      const saved = localStorage.getItem('vividdeck_style') as DeckStyle | null;
      return saved && DECK_STYLES.some((s) => s.id === saved) ? saved : 'classic';
    } catch {
      return 'classic';
    }
  });
  const chooseStyle = (id: DeckStyle) => {
    setDeckStyle(id);
    try {
      localStorage.setItem('vividdeck_style', id);
    } catch {
      /* storage unavailable */
    }
  };
  const toggleAutoTheme = () => {
    setAutoTheme((on) => {
      try {
        localStorage.setItem('vividdeck_auto_theme', on ? 'off' : 'on');
      } catch {
        /* storage unavailable */
      }
      return !on;
    });
  };
  // 'auto' = use the number in the prompt (or a sensible default)
  const [slideCount, setSlideCount] = useState<number | 'auto'>('auto');
  // Student tools: rubric, talk length, group members
  const [tools, setTools] = useState<StudentToolsValue>(EMPTY_TOOLS);
  // Course files live only in this screen's memory and are cleared after the deck is made
  const [materials, setMaterials] = useState<MaterialFile[]>([]);
  const selectedTheme = getTheme(themeId);
  const detected = useMemo(() => analyzePromptLocally(topic), [topic]);

  const chooseTheme = (id: string) => {
    setThemeId(id);
    // Picking a theme by hand means "use this one", so stop auto-matching
    setAutoTheme(false);
    try {
      localStorage.setItem('vividdeck_last_theme', id);
      localStorage.setItem('vividdeck_auto_theme', 'off');
    } catch {
      /* ignore */
    }
  };
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const gentlePrompts = [
    {
      title: 'Artificial Intelligence in Business',
      desc: 'Enterprise strategy, workflow automation, operational ROI, and adoption',
      icon: Sparkles,
      themeColor: '#fef3c7',
      accentColor: '#d97706',
    },
    {
      title: 'Mindful Architecture & Sustainable Spaces',
      desc: 'Circadian daylighting, organic materials, and biophilic interior harmony',
      icon: Heart,
      themeColor: '#fff1f2',
      accentColor: '#e11d48',
    },
    {
      title: 'Artisan Hospitality & Culinary Craft',
      desc: 'Heritage farm-to-table traditions, seasonal harvests, and boutique ateliers',
      icon: Coffee,
      themeColor: '#ecfdf5',
      accentColor: '#059669',
    },
    {
      title: 'Next-Generation Clean Energy Transition',
      desc: 'Decentralized smart grids, battery storage, and net-zero corporate roadmaps',
      icon: Compass,
      themeColor: '#f3e8ff',
      accentColor: '#7c3aed',
    },
  ];

  const handleGenerate = async (selectedPrompt?: string) => {
    const finalTopic = (selectedPrompt || topic).trim();
    if (!finalTopic) {
      setErrorMsg('Please enter a topic or question to generate your presentation.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    setStatusText('Sending prompt to Gemini AI model...');

    const t1 = setTimeout(() => {
      setStatusText('Reading your prompt: slide count, headings and must-haves...');
    }, 1500);

    const t2 = setTimeout(() => {
      setStatusText('Writing slides and searching for matching stock photos...');
    }, 6000);

    try {
      const response = await fetch('/api/generate-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: finalTopic,
          themeId,
          autoTheme,
          style: deckStyle,
          slideCount,
          audience: 'General audience',
          ...toolsPayload(tools, materials, finalTopic),
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || `Server responded with status ${response.status}`);
      }

      if (!data.slides || !Array.isArray(data.slides) || data.slides.length === 0) {
        throw new Error('The AI model did not return any slides. Please try again.');
      }

      const newDeck: PresentationDeck = {
        id: `deck-${Date.now()}`,
        title: data.title || finalTopic,
        subtitle: data.subtitle || 'Executive Presentation Deck',
        theme: data.theme || themeId,
        style: data.style || deckStyle,
        brand: data.brand,
        ...(data.talkMinutes ? { talkMinutes: data.talkMinutes } : {}),
        ...(data.presenters ? { presenters: data.presenters } : {}),
        designSystem: data.designSystem,
        requirements: data.requirements,
        slides: data.slides,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      };

      clearTimeout(t1);
      clearTimeout(t2);
      // Update presentation preview and switch to studio
      setMaterials([]); // privacy: forget the course files once they've been used
      onDeckGenerated(newDeck);
    } catch (err: any) {
      console.error('Presentation generation error:', err);
      clearTimeout(t1);
      clearTimeout(t2);
      setErrorMsg(
        err.message || 'Failed to generate presentation. Please check your network connection and try again.'
      );
    } finally {
      setIsGenerating(false);
      clearTimeout(t1);
      clearTimeout(t2);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between bg-gradient-to-b from-[#fdfbf7] via-[#f7f2ea] to-[#eee7dc] text-stone-800 p-6 md:p-12 overflow-hidden select-text">
      {/* Background Soft 3D Sculpture Accents */}
      <div className="absolute -top-16 -right-16 w-96 h-96 opacity-40 pointer-events-none hidden md:block">
        <ThreeCanvas
          archetype="sculpted-ribbon"
          materialFinish="rose-quartz"
          cameraPreset="cinematic"
          animationSpeed={0.5}
          compactControls={true}
          interactive={false}
        />
      </div>

      {/* Top Warm Header */}
      <header className="relative z-10 max-w-4xl mx-auto w-full flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-serif text-lg font-bold text-stone-900 tracking-tight">
              KayPoint
            </h1>
            <p className="text-[11px] font-sans text-stone-500">
              Gentle 3D Presentations
            </p>
          </div>
        </div>

        <button
          onClick={onExploreSample}
          className="text-xs font-sans font-medium text-stone-600 hover:text-stone-900 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/70 hover:bg-white border border-stone-200 shadow-xs transition-all"
        >
          <span>Explore Sample Deck</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </header>

      {/* Centerpiece: The Warm Prompt Box */}
      <main className="relative z-10 max-w-3xl mx-auto w-full my-auto py-8 space-y-6">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-sans font-medium">
            <Sparkles className="w-3 h-3 text-amber-600" />
            <span>AI-Powered 3D Slide Assembly</span>
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-stone-900 tracking-tight leading-tight">
            What presentation would you like to create?
          </h2>
          <p className="text-stone-600 text-sm sm:text-base max-w-xl mx-auto font-sans font-normal leading-relaxed">
            Enter any topic, thesis, or outline. Gemini will assemble complete slides with structured layouts, metrics, speaker notes, and 3D visual models.
          </p>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-3 shadow-sm animate-in fade-in">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="font-semibold text-sm text-red-900 mb-0.5">Generation Issue</div>
              <div>{errorMsg}</div>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-red-500 hover:text-red-800 text-xs font-bold px-2 py-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Primary Prompt Card */}
        <div className="bg-white/90 border border-stone-200/90 rounded-3xl shadow-xl shadow-stone-200/50 p-6 md:p-8 backdrop-blur-md space-y-5">
          <div className="space-y-2">
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              disabled={isGenerating}
              placeholder="e.g. Create a 7 slide presentation about business with these headings: Introduction, Market, Competitors, Strategy, Finances, Risks, Conclusion"
              className="w-full bg-stone-50/70 border border-stone-200 rounded-2xl p-4 text-stone-800 placeholder-stone-400 text-sm sm:text-base focus:outline-none focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100 transition-all leading-relaxed resize-none"
            />
          </div>

          {/* Live "what I understood" preview of the prompt */}
          {topic.trim().length > 8 && (detected.slideCount || detected.headings.length > 0 || detected.formats.length > 0 || detected.talkMinutes) && (
            <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <ListChecks className="w-3.5 h-3.5" /> I'll follow these instructions exactly:
              </div>
              {detected.slideCount && (
                <div>
                  • <strong>{detected.slideCount} slides</strong>
                  {slideCount !== 'auto' && slideCount !== detected.slideCount ? ' (your prompt overrides the slide count setting)' : ''}
                </div>
              )}
              {detected.headings.length > 0 && (
                <div>
                  • Headings, in order:{' '}
                  {detected.headings.map((h, i) => (
                    <span key={i} className="inline-block px-1.5 py-0.5 mr-1 mb-1 rounded-md bg-white border border-emerald-200">
                      {i + 1}. {h}
                    </span>
                  ))}
                </div>
              )}
              {detected.formats.length > 0 && (
                <div>
                  • Slide formats:{' '}
                  {detected.formats.map((f, i) => (
                    <span key={i} className="inline-block px-1.5 py-0.5 mr-1 mb-1 rounded-md bg-white border border-emerald-200">
                      {f.slide ? `Slide ${f.slide}: ` : ''}
                      {KIND_LABELS[f.kind].split(' (')[0]}
                      {f.about ? ` — ${f.about}` : ''}
                    </span>
                  ))}
                </div>
              )}
              {detected.talkMinutes && !detected.slideCount && <div>• ~{detected.talkMinutes}-minute talk → about {slidesForMinutes(detected.talkMinutes)} slides, notes sized to fit</div>}
              {detected.mustInclude.length > 0 && <div>• Must include: {detected.mustInclude.join('; ')}</div>}
            </div>
          )}

          {/* Slide style */}
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Style</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DECK_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => chooseStyle(st.id)}
                  className={`text-left rounded-2xl border overflow-hidden transition-all ${
                    deckStyle === st.id ? 'border-amber-500 ring-2 ring-amber-200' : 'border-stone-200 hover:border-amber-300'
                  }`}
                >
                  <StylePreview id={st.id} />
                  <div className="px-2.5 py-1.5 bg-white">
                    <div className="text-xs font-semibold text-stone-800">{st.label}</div>
                    <div className="text-[10px] text-stone-500 leading-snug hidden sm:block">{st.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Theme + slide count */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => setIsThemePickerOpen(true)}
              className="flex items-center gap-3 p-1.5 pr-3 rounded-2xl bg-stone-50 hover:bg-white border border-stone-200 hover:border-amber-300 transition-all text-left"
              title="Choose from 100 themes"
            >
              <div className="w-20 shrink-0">
                <ThemePreview theme={selectedTheme} />
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Theme</div>
                <div className="text-xs font-semibold text-stone-800">{selectedTheme.paletteName}</div>
                <div className="text-[10px] text-stone-500">{selectedTheme.familyName}</div>
              </div>
              <span className="ml-1 flex items-center gap-1 text-[11px] font-medium text-amber-700">
                <Palette className="w-3.5 h-3.5" /> Browse {THEME_LIST.length}
              </span>
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={toggleAutoTheme}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                autoTheme ? 'bg-amber-600 text-white border-amber-600 shadow-xs' : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-white'
              }`}
              title="When on, the AI picks the theme whose colours fit your topic. Turn off to always use the theme you chose."
            >
              {autoTheme ? '✓ Match colours to topic' : 'Match colours to topic'}
            </button>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-sans font-medium text-stone-500">Slides:</span>
              {(['auto', 3, 5, 7, 10, 15] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setSlideCount(cnt)}
                  className={`h-7 min-w-7 px-2 rounded-full text-xs font-medium transition-all ${
                    slideCount === cnt ? 'bg-amber-600 text-white shadow-xs font-bold' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                  title={cnt === 'auto' ? 'Use the number in my prompt (or pick for me)' : `${cnt} slides`}
                >
                  {cnt === 'auto' ? 'Auto' : cnt}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={MAX_SLIDES}
                disabled={isGenerating}
                value={typeof slideCount === 'number' && ![3, 5, 7, 10, 15].includes(slideCount) ? slideCount : ''}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  setSlideCount(Number.isFinite(v) ? Math.min(MAX_SLIDES, Math.max(1, v)) : 'auto');
                }}
                placeholder="#"
                className="w-12 h-7 rounded-full bg-stone-100 text-xs text-center text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                title={`Any number from 1 to ${MAX_SLIDES}`}
              />
            </div>
          </div>

          <StudentTools value={tools} onChange={setTools} disabled={isGenerating} materials={materials} onMaterialsChange={setMaterials} prompt={topic} />

          {/* Loading Indicator Status Banner */}
          {isGenerating && (
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-center gap-3">
              <div className="w-5 h-5 rounded-full border-2 border-amber-600 border-t-transparent animate-spin shrink-0" />
              <div className="text-xs font-sans font-medium text-amber-900">
                {statusText || 'Connecting to Gemini AI and generating slides...'}
              </div>
            </div>
          )}

          {/* Action Button */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-stone-100">
            <span className="text-xs text-stone-500 font-sans">
              Gemini writes it · stock photos found online · export to PowerPoint
            </span>

            <button
              onClick={() => handleGenerate()}
              disabled={isGenerating || !topic.trim()}
              className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-sans font-semibold text-sm shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2 transition-all disabled:opacity-40 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating Presentation...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Create Presentation</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Preset Inspiration Ideas */}
        <div className="space-y-3">
          <div className="text-xs font-sans font-semibold text-stone-500 uppercase tracking-wider text-center">
            Or try one of these topics:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gentlePrompts.map((p, idx) => {
              const Icon = p.icon;
              return (
                <button
                  key={idx}
                  onClick={() => {
                    setTopic(p.title);
                    handleGenerate(p.title);
                  }}
                  disabled={isGenerating}
                  className="p-4 rounded-2xl bg-white/70 hover:bg-white border border-stone-200/80 hover:border-amber-300 text-left transition-all flex items-start gap-3.5 group shadow-xs hover:shadow-md cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                    style={{ backgroundColor: p.themeColor, color: p.accentColor }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif text-sm font-bold text-stone-900 group-hover:text-amber-800 transition-colors">
                      {p.title}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5 leading-relaxed line-clamp-1">
                      {p.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Gentle Footer */}
      <footer className="relative z-10 max-w-4xl mx-auto w-full text-center text-xs text-stone-500 font-sans pt-4 border-t border-stone-200/50">
        KayPoint Studio • Real-time AI Generation, 3D Canvas & Cross-Platform Sync
      </footer>
      <ThemePicker
        isOpen={isThemePickerOpen}
        selectedId={themeId}
        onSelect={chooseTheme}
        onClose={() => setIsThemePickerOpen(false)}
      />
    </div>
  );
};
