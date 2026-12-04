// Full-screen presenter for Cinematic and Showcase decks.
// Slides move with a "zoom-through" (cinematic) or "slide-across" (showcase) transition,
// then each slide's own text and photo animations play.
import React, { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import type { PresentationDeck, ThemeConfig } from '../types/presentation';
import { StyledSlide } from './StyledSlide';
import { TalkTimer, PresenterTab } from './SlideExtras';
import { presenterList, presenterColor, memberSlides, stepSlide } from '../utils/group';
import { PracticeCoach } from './PracticeCoach';

interface Props {
  deck: PresentationDeck;
  theme: ThemeConfig;
  initialSlideIndex: number;
  onExit: () => void;
}

export const StyledPresenter: React.FC<Props> = ({ deck, theme, initialSlideIndex, onExit }) => {
  const [i, setI] = useState(Math.min(initialSlideIndex, deck.slides.length - 1));
  const [dir, setDir] = useState(1);
  const [showUi, setShowUi] = useState(true);
  const style = deck.style === 'showcase' ? 'showcase' : deck.style === 'morph' ? 'morph' : 'cinematic';
  // "Practise my part only": skip the other members' slides
  const [solo, setSolo] = useState<string | null>(null);
  const members = presenterList(deck.slides, deck.presenters);
  const go = (n: number) => {
    const next = n === i ? i : stepSlide(deck.slides, i, n > i ? 1 : -1, solo);
    if (next === i) return;
    setDir(next > i ? 1 : -1);
    setI(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) {
        e.preventDefault();
        go(i + 1);
      } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        go(i - 1);
      } else if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Hide the controls after a moment so the slide fills the screen
  useEffect(() => {
    setShowUi(true);
    const tm = setTimeout(() => setShowUi(false), 2500);
    return () => clearTimeout(tm);
  }, [i]);

  const variants =
    style === 'cinematic'
      ? {
          enter: { opacity: 0, scale: 1.25, filter: 'blur(14px)' },
          center: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } },
          exit: { opacity: 0, scale: 0.85, filter: 'blur(10px)', transition: { duration: 0.7, ease: [0.55, 0, 1, 0.45] } },
        }
      : {
          enter: (d: number) => ({ x: d > 0 ? '100%' : '-100%' }),
          center: { x: '0%', transition: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } },
          exit: (d: number) => ({ x: d > 0 ? '-30%' : '30%', opacity: 0.4, transition: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } }),
        };

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden"
      onMouseMove={() => setShowUi(true)}
      onClick={(e) => {
        // Tap the right two-thirds to go forward, the left third to go back
        const x = e.clientX / window.innerWidth;
        go(x < 0.33 ? i - 1 : i + 1);
      }}
    >
      <div className="relative w-full" style={{ maxWidth: 'calc(100vh * 16 / 9)' }}>
        <div className="relative w-full aspect-[16/9] overflow-hidden">
          {style === 'morph' ? (
            // Morph: no slide-level transition. The logo, tabs and panel are shared objects
            // (layoutId) that glide from their old position to their new one.
            <LayoutGroup>
              <div key={deck.slides[i].id} className="absolute inset-0">
                <StyledSlide slide={deck.slides[i]} index={i} total={deck.slides.length} theme={theme} style="morph" animate deckTitle={deck.title} deck={deck} />
              </div>
            </LayoutGroup>
          ) : (
            <AnimatePresence initial={false} custom={dir} mode="sync">
              <motion.div key={deck.slides[i].id} custom={dir} variants={variants as any} initial="enter" animate="center" exit="exit" className="absolute inset-0">
                <StyledSlide slide={deck.slides[i]} index={i} total={deck.slides.length} theme={theme} style={style} animate deckTitle={deck.title} deck={deck} />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Practice timer + who's presenting (group mode) */}
      {(() => {
        const mine = solo ? memberSlides(deck.slides, solo) : [];
        return solo ? (
          <TalkTimer key={solo} minutes={deck.talkMinutes ? deck.talkMinutes / Math.max(1, members.length) : undefined} index={Math.max(0, mine.indexOf(i))} total={mine.length || 1} presenter={solo} corner="top-left" />
        ) : (
          <TalkTimer minutes={deck.talkMinutes} index={i} total={deck.slides.length} presenter={deck.slides[i].presenter} corner="top-left" />
        );
      })()}
      {/* Whose part this is (group mode) */}
      <PresenterTab name={deck.slides[i].presenter} color={presenterColor(deck.slides[i].presenter, members)} part={members.indexOf(deck.slides[i].presenter || '') + 1} parts={members.length} />
      {/* Voice-only rehearsal coach */}
      <PracticeCoach
        slides={deck.slides}
        index={i}
        talkMinutes={deck.talkMinutes}
        presenters={members}
        solo={solo}
        onSolo={(name) => {
          setSolo(name);
          const first = name ? memberSlides(deck.slides, name)[0] : undefined;
          if (first !== undefined && first !== i) {
            setDir(first > i ? 1 : -1);
            setI(first);
          }
        }}
      />

      {/* Controls */}
      <div
        className={`absolute inset-x-0 top-0 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/70 to-transparent transition-opacity duration-500 ${showUi ? 'opacity-100' : 'opacity-0'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <span />
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-white/70 mr-2">
            {i + 1} / {deck.slides.length}
          </span>
          <button onClick={() => go(i - 1)} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white" title="Previous">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => go(i + 1)} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white" title="Next">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={onExit} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white" title="Exit (Esc)">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
