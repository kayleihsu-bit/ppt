import React, { useState } from 'react';
import { PresentationDeck } from '../types/presentation';
import { Sparkles, Wand2, Compass, Heart, Feather, Coffee, ArrowRight, AlertCircle, RefreshCw } from 'lucide-react';
import { ThreeCanvas } from './ThreeCanvas';

interface PromptHeroProps {
  onDeckGenerated: (deck: PresentationDeck) => void;
  onExploreSample: () => void;
}

export const PromptHero: React.FC<PromptHeroProps> = ({
  onDeckGenerated,
  onExploreSample,
}) => {
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState<'cashmere' | 'sage' | 'blush' | 'lavender'>('cashmere');
  const [slideCount, setSlideCount] = useState<number>(5);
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
      setStatusText(`Crafting ${slideCount} custom slides with narrative and 3D visual geometry...`);
    }, 1500);

    const t2 = setTimeout(() => {
      setStatusText('Assembling executive metrics, layout suggestions, and transitions...');
    }, 4000);

    try {
      const response = await fetch('/api/generate-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: finalTopic,
          tone,
          slideCount,
          audience: 'Executive Board & Key Stakeholders',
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
        theme: data.theme || tone,
        slides: data.slides,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      };

      clearTimeout(t1);
      clearTimeout(t2);
      // Update presentation preview and switch to studio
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
              VividDeck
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
              placeholder="e.g. Create a 5-slide presentation about artificial intelligence in business."
              className="w-full bg-stone-50/70 border border-stone-200 rounded-2xl p-4 text-stone-800 placeholder-stone-400 text-sm sm:text-base focus:outline-none focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100 transition-all leading-relaxed resize-none"
            />
          </div>

          {/* Soft Style Selector Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-sans font-medium text-stone-500">Color Palette:</span>
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'cashmere', label: 'Cashmere', dot: '#f5eedc' },
                  { id: 'sage', label: 'Sage', dot: '#a7d7c5' },
                  { id: 'blush', label: 'Rose', dot: '#fbcfe8' },
                  { id: 'lavender', label: 'Lilac', dot: '#ede9fe' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setTone(t.id as any)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all ${
                      tone === t.id
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-stone-300"
                      style={{ backgroundColor: t.dot }}
                    />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-sans font-medium text-stone-500">Slide Count:</span>
              {[3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setSlideCount(cnt)}
                  className={`w-7 h-7 rounded-full text-xs font-medium transition-all ${
                    slideCount === cnt
                      ? 'bg-amber-600 text-white shadow-xs font-bold'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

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
              Connected directly to Google Gemini model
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
                  <span>Create 3D Presentation</span>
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
        VividDeck 3D Studio • Real-time AI Generation, 3D Canvas & Cross-Platform Sync
      </footer>
    </div>
  );
};
