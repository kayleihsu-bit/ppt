import React, { useState, useEffect } from 'react';
import { PresentationDeck, Slide, ThemeConfig, VersionSnapshot, Collaborator, SlideComment } from './types/presentation';
import { THEMES, INITIAL_DECK } from './data/initialDeck';
import { PromptHero } from './components/PromptHero';
import { SlideSidebar } from './components/SlideSidebar';
import { SlideViewer } from './components/SlideViewer';
import { PresentationMode } from './components/PresentationMode';
import { AiDeckGeneratorModal } from './components/AiDeckGeneratorModal';
import { ExportModal } from './components/ExportModal';
import { VersionHistoryDrawer } from './components/VersionHistoryDrawer';
import { CollaborationModal } from './components/CollaborationModal';
import { DeviceSimulatorBar, DeviceMode } from './components/DeviceSimulatorBar';
import { MobileRemoteView } from './components/MobileRemoteView';
import { ThemePicker, ThemePreview } from './components/ThemePicker';
import { getTheme } from './data/themes';
import {
  Sparkles,
  Maximize2,
  Share2,
  Download,
  History,
  Plus,
  ArrowLeft,
  Check,
  ListChecks,
  X,
} from 'lucide-react';

export default function App() {
  // Start on the prompt screen as requested by user ("Make the website where it starts with the prompt")
  const [currentView, setCurrentView] = useState<'prompt' | 'studio'>('prompt');

  // Main deck state with local persistence
  const [deck, setDeck] = useState<PresentationDeck>(() => {
    try {
      const saved = localStorage.getItem('vividdeck_deck_soft');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved deck, using initial', e);
    }
    return INITIAL_DECK;
  });

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPresenting, setIsPresenting] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'saved'>('synced');
  const [isAiEnhancing, setIsAiEnhancing] = useState(false);
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);
  const [showChecklist, setShowChecklist] = useState(true);

  // Version Snapshots history
  const [versions, setVersions] = useState<VersionSnapshot[]>(() => {
    try {
      const saved = localStorage.getItem('vividdeck_versions_soft');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved versions', e);
    }
    return [
      {
        id: 'ver-initial',
        version: 1,
        timestamp: Date.now() - 3600000 * 2,
        author: 'Lumina Studio',
        label: 'Mindful Spaces Master Deck',
        deck: INITIAL_DECK,
      },
    ];
  });

  // Simulated live collaborators with soft, natural profiles
  const [collaborators] = useState<Collaborator[]>([
    {
      id: 'collab-1',
      name: 'Claire Delacroix',
      role: 'Creative Director',
      avatarBg: '#f59e0b',
      color: '#d97706',
      activeSlideId: 'slide-lumina-01',
      status: 'online',
    },
    {
      id: 'collab-2',
      name: 'Mateo Rossi',
      role: 'Architect & Craft',
      avatarBg: '#10b981',
      color: '#059669',
      activeSlideId: 'slide-lumina-02',
      status: 'editing',
    },
    {
      id: 'collab-3',
      name: 'Hannah Chen',
      role: 'Story & Narrative',
      avatarBg: '#f43f5e',
      color: '#e11d48',
      activeSlideId: 'slide-lumina-03',
      status: 'online',
    },
  ]);

  // Slide comments
  const [comments, setComments] = useState<SlideComment[]>([
    {
      id: 'comment-1',
      slideId: 'slide-lumina-01',
      author: 'Claire Delacroix',
      avatarBg: '#f59e0b',
      content: 'The warm champagne ribbon 3D sculpture and circadian lighting notes give this opening slide such a calming presence.',
      timestamp: Date.now() - 1000 * 60 * 30,
      resolved: false,
    },
  ]);

  const activeTheme: ThemeConfig =
    deck.customTheme && deck.customTheme.id === deck.theme ? deck.customTheme : THEMES[deck.theme] || getTheme(deck.theme);
  const [showSources, setShowSources] = useState(false);
  const currentSlide = deck.slides[activeSlideIndex] || deck.slides[0];

  // Auto-Save engine to localStorage
  useEffect(() => {
    setSyncStatus('syncing');
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('vividdeck_deck_soft', JSON.stringify(deck));
        localStorage.setItem('vividdeck_versions_soft', JSON.stringify(versions));
        setSyncStatus('synced');
      } catch (err) {
        console.error('Storage save error', err);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [deck, versions]);

  const handleUpdateSlide = (updated: Partial<Slide>) => {
    setDeck((prev) => {
      const updatedSlides = [...prev.slides];
      updatedSlides[activeSlideIndex] = {
        ...updatedSlides[activeSlideIndex],
        ...updated,
      };
      return {
        ...prev,
        slides: updatedSlides,
        updatedAt: Date.now(),
      };
    });
  };

  const handleAddSlide = (layout = 'hero-split') => {
    const newSlide: Slide = {
      id: `slide-${Date.now()}`,
      title: 'Our Dedicated Journey Together',
      eyebrow: `0${deck.slides.length + 1} / GENTLE MILESTONES`,
      subtitle: 'Listening deeply and bringing peaceful spaces into being',
      content:
        'Every step of the process is unhurried and personal, ensuring the final work feels like a natural extension of your daily life and family rituals.',
      bulletPoints: [
        { title: 'Attentive Listening', desc: 'Understanding your rhythm of daily life and natural preferences.' },
        { title: 'Honest Textures', desc: 'Sourcing natural stones, organic textiles, and living greenery.' },
        { title: 'Lasting Tranquility', desc: 'Creating calm sanctuaries designed to endure for decades.' },
      ],
      metrics: [
        { label: 'Care & Reverence', value: '100%', trend: 'Client care score', change: 'Pure Heart' },
        { label: 'Natural Daylight', value: '95%', trend: 'Rooms illuminated', change: 'Sunlit' },
        { label: 'Artisan Finish', value: '50+ yrs', trend: 'Heritage durability', change: 'Enduring' },
      ],
      quote: {
        text: 'True beauty is quiet; it welcomes us and lets us rest.',
        author: 'Lumina Collective',
        role: 'Design & Human Well-being',
      },
      layout: layout as any,
      threeArchetype: 'sculpted-ribbon',
      threeSettings: {
        material: 'champagne',
        cameraAngle: 'cinematic',
        animationSpeed: 0.8,
        wireframe: false,
        exploded: 0,
      },
      speakerNotes: 'Speak with quiet warmth. Allow the audience to absorb the serene 3D sculpture before moving on.',
      transition: 'glass-fade',
    };

    setDeck((prev) => ({
      ...prev,
      slides: [...prev.slides, newSlide],
      updatedAt: Date.now(),
    }));
    setActiveSlideIndex(deck.slides.length);
  };

  const handleDuplicateSlide = (index: number) => {
    const target = deck.slides[index];
    if (!target) return;
    const duplicated: Slide = {
      ...JSON.parse(JSON.stringify(target)),
      id: `slide-${Date.now()}`,
      title: `${target.title} (Copy)`,
    };
    const newSlides = [...deck.slides];
    newSlides.splice(index + 1, 0, duplicated);
    setDeck((prev) => ({ ...prev, slides: newSlides, updatedAt: Date.now() }));
    setActiveSlideIndex(index + 1);
  };

  const handleDeleteSlide = (index: number) => {
    if (deck.slides.length <= 1) return;
    const newSlides = deck.slides.filter((_, i) => i !== index);
    setDeck((prev) => ({ ...prev, slides: newSlides, updatedAt: Date.now() }));
    setActiveSlideIndex((prev) => Math.min(prev, newSlides.length - 1));
  };

  const handleMoveSlide = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= deck.slides.length) return;
    const newSlides = [...deck.slides];
    const [moved] = newSlides.splice(index, 1);
    newSlides.splice(newIndex, 0, moved);
    setDeck((prev) => ({ ...prev, slides: newSlides, updatedAt: Date.now() }));
    setActiveSlideIndex(newIndex);
  };

  const handleDeckGenerated = (newDeck: PresentationDeck) => {
    const newSnapshot: VersionSnapshot = {
      id: `ver-${Date.now()}`,
      version: versions.length + 1,
      timestamp: Date.now(),
      author: 'AI Studio Engine',
      label: `Crafted: ${newDeck.title.slice(0, 24)}...`,
      deck: newDeck,
    };
    setVersions((prev) => [newSnapshot, ...prev]);
    setDeck(newDeck);
    setActiveSlideIndex(0);
    setShowChecklist(true);
    setCurrentView('studio'); // Smoothly transition into the presentation studio!
  };

  const handleAiEnhanceSlide = async () => {
    setIsAiEnhancing(true);
    try {
      const response = await fetch('/api/ai-enhance-slide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slide: currentSlide }),
      });
      if (response.ok) {
        const enhancedSlide = await response.json();
        handleUpdateSlide(enhancedSlide);
      }
    } catch (err) {
      console.error('Enhance slide error:', err);
    } finally {
      setIsAiEnhancing(false);
    }
  };

  const handleCreateMilestone = (label: string) => {
    const newSnapshot: VersionSnapshot = {
      id: `ver-${Date.now()}`,
      version: versions.length + 1,
      timestamp: Date.now(),
      author: 'Manual Milestone',
      label,
      deck: JSON.parse(JSON.stringify(deck)),
    };
    setVersions((prev) => [newSnapshot, ...prev]);
  };

  const handleRestoreVersion = (snapshot: VersionSnapshot) => {
    setDeck(JSON.parse(JSON.stringify(snapshot.deck)));
    setActiveSlideIndex(0);
    setIsHistoryDrawerOpen(false);
  };

  const handleImportBackup = (importedDeck: PresentationDeck) => {
    setDeck(importedDeck);
    setActiveSlideIndex(0);
    setIsHistoryDrawerOpen(false);
  };

  const handleAddComment = (content: string) => {
    const newComment: SlideComment = {
      id: `comm-${Date.now()}`,
      slideId: currentSlide.id,
      author: 'You (Editor)',
      avatarBg: '#d97706',
      content,
      timestamp: Date.now(),
      resolved: false,
    };
    setComments((prev) => [...prev, newComment]);
  };

  const handleResolveComment = (id: string) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, resolved: true } : c)));
  };

  // If on the prompt hero view, render the serene prompt screen!
  if (currentView === 'prompt') {
    return (
      <PromptHero
        onDeckGenerated={handleDeckGenerated}
        onExploreSample={() => setCurrentView('studio')}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-[#fdfbf7] text-stone-800 overflow-hidden font-sans">
      {/* Top Soft Studio Bar */}
      <header className="h-14 border-b border-stone-200/90 bg-white/80 backdrop-blur-md px-4 flex items-center justify-between z-30 shrink-0">
        {/* Return to Prompt Screen + Deck Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentView('prompt')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-sans font-medium transition-colors shadow-2xs"
            title="Start a new presentation prompt"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Prompt</span>
          </button>

          <div className="w-px h-6 bg-stone-200" />

          <div className="flex flex-col">
            <input
              type="text"
              value={deck.title}
              onChange={(e) => setDeck((prev) => ({ ...prev, title: e.target.value }))}
              className="font-serif font-bold text-sm text-stone-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-400 focus:outline-none transition-colors"
              placeholder="Presentation Deck Title"
            />
            <div className="flex items-center gap-2 text-[10px] font-sans text-stone-500">
              <span className="text-emerald-700 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {syncStatus === 'syncing' ? 'Saving...' : 'Saved to Cloud'}
              </span>
              <span>•</span>
              <span>v{versions.length}</span>
            </div>
          </div>
        </div>

        {/* Center: Device Simulator Bar */}
        <div className="hidden lg:flex items-center">
          <DeviceSimulatorBar
            currentMode={deviceMode}
            onModeChange={setDeviceMode}
            syncStatus={syncStatus}
          />
        </div>

        {/* Right Actions: AI Assemble, Theme Palette, History, Share, Export, Present */}
        <div className="flex items-center gap-2">
          {/* Quick AI Refine / Generate */}
          <button
            onClick={() => setIsAiModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            <span className="hidden sm:inline">AI Studio</span>
          </button>

          {/* Theme gallery (100 themes) */}
          <button
            onClick={() => setIsThemePickerOpen(true)}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs text-stone-700 shadow-2xs"
            title="Change theme (100 themes)"
          >
            <div className="w-10">
              <ThemePreview theme={activeTheme} />
            </div>
            <span className="hidden md:inline font-medium">{activeTheme.paletteName || 'Theme'}</span>
          </button>

          {/* Version History */}
          <button
            onClick={() => setIsHistoryDrawerOpen(true)}
            className="p-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 transition-all text-xs flex items-center gap-1.5 shadow-2xs"
            title="Version History & Backup"
          >
            <History className="w-4 h-4 text-stone-500" />
            <span className="hidden xl:inline text-xs">History</span>
          </button>

          {/* Collaboration & Sharing */}
          <button
            onClick={() => setIsCollabModalOpen(true)}
            className="p-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 transition-all text-xs flex items-center gap-1.5 shadow-2xs"
            title="Live Collaboration & Share"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span className="hidden xl:inline text-xs">Share</span>
          </button>

          {/* Export Modal */}
          <button
            onClick={() => setIsExportModalOpen(true)}
            className="p-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 transition-all text-xs flex items-center gap-1.5 shadow-2xs"
            title="Export to PDF, Keynote, PPTX"
          >
            <Download className="w-4 h-4 text-amber-600" />
            <span className="hidden xl:inline text-xs">Export</span>
          </button>

          {/* Fullscreen Present */}
          <button
            onClick={() => setIsPresenting(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Present</span>
          </button>
        </div>
      </header>

      {/* Prompt checklist: shows how the deck followed the user's instructions */}
      {showChecklist && deck.requirements && deck.requirements.checks?.length > 0 && (
        <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-900 flex items-start gap-3 shrink-0">
          <ListChecks className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 flex-1">
            <span className="font-semibold">Prompt check:</span>
            {deck.requirements.checks.map((c, i) => (
              <span key={i} className={c.passed ? 'text-emerald-800' : 'text-amber-800'}>
                {c.passed ? '✓' : '⚠'} {c.label}
              </span>
            ))}
          </div>
          {deck.sources && deck.sources.length > 0 && (
            <button onClick={() => setShowSources((v) => !v)} className="shrink-0 underline font-medium text-emerald-800">
              Sources ({deck.sources.length})
            </button>
          )}
          <button onClick={() => setShowChecklist(false)} className="p-0.5 rounded hover:bg-emerald-100" title="Hide">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {showChecklist && showSources && deck.sources && deck.sources.length > 0 && (
        <div className="px-4 py-2 bg-white border-b border-emerald-200 text-xs text-stone-700 space-y-1 max-h-40 overflow-y-auto shrink-0">
          {deck.sources.map((src, i) => (
            <div key={i} className="truncate">
              {i + 1}.{' '}
              <a href={src.url} target="_blank" rel="noreferrer" className="text-emerald-800 underline">
                {src.title}
              </a>
              {src.publisher && src.publisher !== src.title ? <span className="text-stone-500"> · {src.publisher}</span> : null}
            </div>
          ))}
        </div>
      )}

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden">
        {deviceMode === 'mobile' ? (
          <MobileRemoteView
            deck={deck}
            currentSlideIndex={activeSlideIndex}
            onSelectSlide={setActiveSlideIndex}
            onUpdateNotes={(notes) => handleUpdateSlide({ speakerNotes: notes })}
            onExitMobileMode={() => setDeviceMode('desktop')}
          />
        ) : (
          <>
            {/* Left Slides Sidebar */}
            <SlideSidebar
              slides={deck.slides}
              activeSlideIndex={activeSlideIndex}
              onSelectSlide={setActiveSlideIndex}
              onAddSlide={handleAddSlide}
              onDuplicateSlide={handleDuplicateSlide}
              onDeleteSlide={handleDeleteSlide}
              onMoveSlide={handleMoveSlide}
            />

            {/* Central Slide Editor & 3D Stage */}
            <main
              className={`flex-1 flex flex-col overflow-hidden transition-all duration-300 ${
                deviceMode === 'tablet' ? 'max-w-4xl mx-auto my-4 rounded-3xl border border-stone-300 shadow-xl' : ''
              }`}
            >
              <SlideViewer
                slide={currentSlide}
                theme={activeTheme}
                deck={deck}
                onUpdateSlide={handleUpdateSlide}
                onAiEnhance={handleAiEnhanceSlide}
                isAiEnhancing={isAiEnhancing}
                onPresent={() => setIsPresenting(true)}
              />
            </main>
          </>
        )}
      </div>

      {/* Fullscreen Presentation Mode */}
      {isPresenting && (
        <PresentationMode
          deck={deck}
          theme={activeTheme}
          initialSlideIndex={activeSlideIndex}
          onExit={() => setIsPresenting(false)}
        />
      )}

      {/* AI Deck Generator Modal */}
      <AiDeckGeneratorModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onDeckGenerated={handleDeckGenerated}
      />

      {/* Export to PDF & Keynote Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        deck={deck}
      />

      {/* Version History & Secure Backup Drawer */}
      <VersionHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        versions={versions}
        currentDeck={deck}
        onRestoreVersion={handleRestoreVersion}
        onCreateMilestone={handleCreateMilestone}
        onImportBackup={handleImportBackup}
      />

      <ThemePicker
        isOpen={isThemePickerOpen}
        selectedId={deck.theme}
        onSelect={(id) => setDeck((prev) => ({ ...prev, theme: id, updatedAt: Date.now() }))}
        onClose={() => setIsThemePickerOpen(false)}
        customTheme={deck.customTheme || null}
      />

      {/* Collaboration & Sharing Modal */}
      <CollaborationModal
        isOpen={isCollabModalOpen}
        onClose={() => setIsCollabModalOpen(false)}
        collaborators={collaborators}
        comments={comments}
        currentSlideId={currentSlide.id}
        onAddComment={handleAddComment}
        onResolveComment={handleResolveComment}
      />
    </div>
  );
}
