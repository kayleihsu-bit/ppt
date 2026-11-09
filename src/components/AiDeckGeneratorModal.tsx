import React, { useState } from 'react';
import { PresentationDeck } from '../types/presentation';
import { Sparkles, Wand2, X, AlertCircle, RefreshCw } from 'lucide-react';

interface AiDeckGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeckGenerated: (deck: PresentationDeck) => void;
}

export const AiDeckGeneratorModal: React.FC<AiDeckGeneratorModalProps> = ({
  isOpen,
  onClose,
  onDeckGenerated,
}) => {
  const [topic, setTopic] = useState('');
  // 'auto' = theme designed from the prompt's topic; the pills pick a fixed palette instead
  const [tone, setTone] = useState<'auto' | 'cashmere' | 'sage' | 'blush' | 'lavender'>('auto');
  const [slideCount, setSlideCount] = useState<number>(5);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (selectedTopic?: string) => {
    const finalTopic = (selectedTopic || topic).trim();
    if (!finalTopic) {
      setErrorMsg('Please specify a presentation topic.');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    setGenerationStep('Sending request to Gemini AI...');

    const t1 = setTimeout(() => {
      setGenerationStep(`Assembling ${slideCount} custom slides with narrative and 3D models...`);
    }, 1500);

    try {
      const response = await fetch('/api/generate-deck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: finalTopic,
          themeId: tone,
          slideCount,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || `Server responded with status ${response.status}`);
      }

      if (!data.slides || !Array.isArray(data.slides) || data.slides.length === 0) {
        throw new Error('No slides returned by model.');
      }

      const newDeck: PresentationDeck = {
        id: `deck-${Date.now()}`,
        title: data.title || finalTopic,
        subtitle: data.subtitle || 'Executive Presentation Deck',
        theme: data.theme || tone,
        customTheme: data.customTheme,
        sources: data.sources,
        requirements: data.requirements,
        designSystem: data.designSystem,
        slides: data.slides,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      };

      clearTimeout(t1);
      onDeckGenerated(newDeck);
      onClose();
    } catch (err: any) {
      console.error('Modal generation error:', err);
      clearTimeout(t1);
      setErrorMsg(err.message || 'Failed to generate presentation. Please try again.');
    } finally {
      setIsGenerating(false);
      clearTimeout(t1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-[#fdfbf7] border border-stone-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-stone-800">
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-200/80 flex items-center justify-between bg-white/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 font-serif">
                Generate Presentation with AI
              </h3>
              <p className="text-xs text-stone-500 font-sans">
                Enter your prompt and Gemini will assemble complete slides.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="text-stone-400 hover:text-stone-700 transition-colors p-1.5 rounded-full hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <div className="flex-1">{errorMsg}</div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-sans font-semibold text-stone-700">
              Presentation Topic or Prompt:
            </label>
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              disabled={isGenerating}
              placeholder="e.g. Create a 5-slide presentation about artificial intelligence in business."
              className="w-full bg-white border border-stone-200 rounded-2xl p-3.5 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 transition-all leading-relaxed resize-none shadow-2xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-sans font-medium text-stone-600 block mb-1">
                Color Palette:
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as any)}
                disabled={isGenerating}
                className="w-full bg-white border border-stone-200 rounded-xl p-2.5 text-xs text-stone-700 focus:outline-none focus:border-amber-400 shadow-2xs"
              >
                <option value="auto">✨ Match my topic (auto)</option>
                <option value="cashmere">Warm Cashmere & Cream</option>
                <option value="sage">Eucalyptus & Soft Linen</option>
                <option value="blush">Petal Rose & Champagne</option>
                <option value="lavender">Morning Mist & Lilac</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-sans font-medium text-stone-600 block mb-1">
                Slide Count:
              </label>
              <select
                value={slideCount}
                onChange={(e) => setSlideCount(Number(e.target.value))}
                disabled={isGenerating}
                className="w-full bg-white border border-stone-200 rounded-xl p-2.5 text-xs text-stone-700 focus:outline-none focus:border-amber-400 shadow-2xs"
              >
                <option value={3}>3 Slides (Brief Overview)</option>
                <option value={4}>4 Slides (Standard Deck)</option>
                <option value={5}>5 Slides (Executive Strategy)</option>
                <option value={6}>6 Slides (Comprehensive Keynote)</option>
              </select>
            </div>
          </div>

          {isGenerating && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-2">
              <div className="w-6 h-6 rounded-full border-2 border-amber-400 border-t-amber-700 animate-spin mx-auto" />
              <div className="text-xs font-serif font-medium text-amber-900">
                {generationStep}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white/70 border-t border-stone-200 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="px-4 py-2 text-xs font-sans font-medium text-stone-600 hover:text-stone-800"
          >
            Cancel
          </button>
          <button
            onClick={() => handleGenerate()}
            disabled={isGenerating || !topic.trim()}
            className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-sans font-semibold shadow-md flex items-center gap-2 transition-all disabled:opacity-40 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Assembling Deck...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" />
                <span>Assemble Presentation</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
