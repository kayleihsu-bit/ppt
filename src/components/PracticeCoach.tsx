// Voice-only practice coach for Present mode.
// Listens through the microphone while you rehearse and, when you stop, shows your pace,
// filler words and the key points you skipped on each slide. Nothing is recorded or saved:
// the browser turns speech into text, and the text is dropped when you close the report.
import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, X } from 'lucide-react';
import type { Slide } from '../types/presentation';

const FILLERS = ['um', 'uh', 'er', 'ah', 'like', 'you know', 'basically', 'actually', 'literally', 'kind of', 'sort of', 'i mean'];
const STOP = new Set('the a an and or but of to in on for with is are was were be this that these those it its as at by from your you our we they their them i my me so not can will would should have has had more most very just also into than then there here what which who how why about over under after before'.split(' '));

interface SlideStats {
  seconds: number;
  words: number;
  fillers: Record<string, number>;
  transcript: string;
}

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
const stem = (w: string) => w.replace(/(ing|ed|es|s|ly)$/, '').slice(0, 6);

/** The key points we expect to hear on a slide: bullet titles, metric labels, column headings. */
function keyPoints(s: Slide): string[] {
  if (s.layout === 'references') return []; // Sources slide: nothing to say out loud
  const pts = [
    ...(s.bulletPoints || []).map((b) => b.title),
    ...(s.metrics || []).map((m) => m.label),
    ...(s.columns || []).map((c) => c.heading),
  ].filter(Boolean);
  return pts.length ? pts : [s.title];
}

function pointCovered(point: string, spoken: Set<string>): boolean {
  const ws = words(point).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
  if (!ws.length) return true;
  return ws.filter((w) => spoken.has(w)).length / ws.length >= 0.5;
}

function countFillers(text: string): Record<string, number> {
  const t = ` ${text.toLowerCase().replace(/[^a-z' ]+/g, ' ')} `;
  const out: Record<string, number> = {};
  for (const f of FILLERS) {
    const n = (t.match(new RegExp(`(?<= )${f}(?= )`, 'g')) || []).length;
    if (n) out[f] = n;
  }
  return out;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** Words shown on the slide (to notice when someone reads it out word for word). */
function slideText(s: Slide): string {
  return [s.title, s.subtitle, s.content, ...(s.bulletPoints || []).flatMap((b) => [b.title, b.desc]), ...(s.columns || []).flatMap((c) => [c.heading, ...(c.points || [])])].join(' ');
}
/** Share of the slide's 4-word phrases that were said exactly. */
function readAloudShare(slide: Slide, transcript: string): number {
  const sw = words(slideText(slide).replace(/\*/g, ''));
  if (sw.length < 14) return 0;
  const spoken = ` ${words(transcript).join(' ')} `;
  let hits = 0,
    total = 0;
  for (let i = 0; i + 4 <= sw.length; i += 2) {
    total++;
    if (spoken.includes(` ${sw.slice(i, i + 4).join(' ')} `)) hits++;
  }
  return total ? hits / total : 0;
}

interface Props {
  slides: Slide[];
  index: number;
  talkMinutes?: number;
  /** Group mode: members in speaking order */
  presenters?: string[];
  /** "Practise my part only": the member whose slides are rehearsed (others are skipped) */
  solo?: string | null;
  onSolo?: (name: string | null) => void;
  /** Distance from the bottom of the screen, so it clears other controls */
  bottom?: number;
}

export const PracticeCoach: React.FC<Props> = ({ slides, index, talkMinutes, bottom = 16, presenters = [], solo = null, onSolo }) => {
  const Rec: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState('');
  const [report, setReport] = useState<SlideStats[] | null>(null);
  const [liveFillers, setLiveFillers] = useState<Record<string, number>>({});
  const [flash, setFlash] = useState('');
  const stats = useRef<SlideStats[]>([]);
  const current = useRef(index);
  const since = useRef(Date.now());
  const rec = useRef<any>(null);
  const wantOn = useRef(false);

  const blank = (): SlideStats[] => slides.map(() => ({ seconds: 0, words: 0, fillers: {}, transcript: '' }));
  // Add the time spent on the slide we're leaving
  const tick = () => {
    const now = Date.now();
    const s = stats.current[current.current];
    if (s) s.seconds += (now - since.current) / 1000;
    since.current = now;
  };

  useEffect(() => {
    if (on) tick();
    current.current = index;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const start = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (!Rec) return;
    setError('');
    setReport(null);
    setLiveFillers({});
    stats.current = blank();
    current.current = index;
    since.current = Date.now();
    const r = new Rec();
    r.continuous = true;
    r.interimResults = true;
    r.lang = 'en-US';
    r.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          const s = stats.current[current.current];
          if (s) {
            s.transcript += ` ${text}`;
            s.words += words(text).length;
          }
          // Live filler-word feedback while you talk
          const f = countFillers(text);
          const keys = Object.keys(f);
          if (keys.length) {
            setLiveFillers((prev) => {
              const next = { ...prev };
              keys.forEach((k) => (next[k] = (next[k] || 0) + f[k]));
              return next;
            });
            setFlash(`"${keys[0]}"`);
            setTimeout(() => setFlash(''), 1400);
          }
        } else interim += text;
      }
      setLive(interim.slice(-80));
    };
    r.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError(window.self !== window.top ? 'The microphone is blocked inside this preview window. Open the app in its own tab, allow the microphone, and try again.' : 'Microphone access was blocked. Click the icon left of the web address, allow Microphone, and try again.');
        wantOn.current = false;
        setOn(false);
      }
    };
    // Browsers stop listening after a pause; keep going until the user presses Stop
    r.onend = () => {
      if (wantOn.current) {
        try {
          r.start();
        } catch {
          /* already restarting */
        }
      }
    };
    rec.current = r;
    wantOn.current = true;
    try {
      r.start();
      setOn(true);
    } catch {
      setError("Couldn't start the microphone.");
    }
  };

  const stop = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    wantOn.current = false;
    tick();
    try {
      rec.current?.stop();
    } catch {
      /* ignore */
    }
    rec.current = null;
    setOn(false);
    setLive('');
    stats.current.forEach((s) => (s.fillers = countFillers(s.transcript)));
    setReport(stats.current.map((s) => ({ ...s })));
  };

  // Stop listening if the presenter closes
  useEffect(
    () => () => {
      wantOn.current = false;
      try {
        rec.current?.stop();
      } catch {
        /* ignore */
      }
    },
    []
  );

  const stopClicks = (e: React.SyntheticEvent) => e.stopPropagation();

  // ---------------------------------------------------------------- report
  if (report) {
    const inScope = (i: number) => !solo || slides[i]?.presenter === solo;
    const groupSize = Math.max(1, presenters.length);
    const target = talkMinutes ? (solo ? talkMinutes / groupSize : talkMinutes) : 0;
    const total = report.reduce((n, s, i) => n + (inScope(i) ? s.seconds : 0), 0);
    const totalWords = report.reduce((n, s, i) => n + (inScope(i) ? s.words : 0), 0);
    const wpm = total > 5 ? Math.round(totalWords / (total / 60)) : 0;
    const fillerTotals: Record<string, number> = {};
    report.forEach((s, i) => inScope(i) && Object.entries(s.fillers).forEach(([k, v]) => (fillerTotals[k] = (fillerTotals[k] || 0) + (v as number))));
    const fillerCount = Object.values(fillerTotals).reduce((a, b) => a + b, 0);
    const rows = report
      .map((s, i) => {
        const spoken = new Set(words(s.transcript).map(stem));
        const pts = keyPoints(slides[i]);
        const missed = pts.filter((p) => !pointCovered(p, spoken));
        const reading = readAloudShare(slides[i], s.transcript) >= 0.35;
        return { i, s, pts, missed, reading, wpm: s.seconds > 5 ? Math.round(s.words / (s.seconds / 60)) : 0 };
      })
      .filter((r) => inScope(r.i));
    const practised = rows.filter((r) => r.s.seconds >= 3);
    const tips: string[] = [];
    if (target) {
      const diff = total - target * 60;
      const what = solo ? `your ${fmt(target * 60)} share` : `your ${fmt(target * 60)} target`;
      if (diff > 30) tips.push(`You ran ${fmt(diff)} over ${what} — trim the slides where you spent longest.`);
      else if (diff < -30) tips.push(`You finished ${fmt(-diff)} short of ${what} — expand on your examples.`);
      else tips.push(`Great timing — right on ${what}.`);
    }
    const readSlides = rows.filter((r) => r.reading && r.s.seconds >= 3);
    if (readSlides.length) tips.push(`It sounds like you read slide ${readSlides.map((r) => r.i + 1).join(', ')} word for word. Say it in your own words and add an example — many rubrics mark down reading.`);
    if (wpm > 170) tips.push(`You spoke fast (${wpm} words/min). Aim for 130–160 so people can follow.`);
    else if (wpm && wpm < 110) tips.push(`You spoke slowly (${wpm} words/min). Aim for 130–160 to keep energy up.`);
    else if (wpm) tips.push(`Good pace: ${wpm} words/min.`);
    if (fillerCount > 0 && fillerCount < 5) tips.push(`Only ${fillerCount} filler word${fillerCount > 1 ? 's' : ''} — nice and clean.`);
    if (fillerCount >= 5) {
      const top = Object.entries(fillerTotals).sort((a, b) => b[1] - a[1])[0];
      tips.push(`${fillerCount} filler words — mostly "${top[0]}". Try a short pause instead.`);
    }
    const missedAll = practised.reduce((n, r) => n + r.missed.length, 0);
    if (missedAll) tips.push(`You skipped ${missedAll} key point${missedAll > 1 ? 's' : ''} — they're listed below.`);

    return (
      <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" onClick={stopClicks} onMouseMove={stopClicks}>
        <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white text-stone-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-amber-600">Practice report</div>
              <div className="text-2xl font-bold mt-1">
                {fmt(total)}
                {target ? <span className="text-base font-normal text-stone-500"> / {fmt(target * 60)} {solo ? `${solo}'s share` : 'target'}</span> : null}
              </div>
            </div>
            <button onClick={() => setReport(null)} className="p-2 rounded-full hover:bg-stone-100" title="Close (the transcript is discarded)">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-stone-50 p-3">
              <div className="text-xl font-bold">{wpm || '—'}</div>
              <div className="text-[11px] text-stone-500">words / min</div>
            </div>
            <div className="rounded-2xl bg-stone-50 p-3">
              <div className="text-xl font-bold">{fillerCount}</div>
              <div className="text-[11px] text-stone-500">filler words</div>
            </div>
            <div className="rounded-2xl bg-stone-50 p-3">
              <div className="text-xl font-bold">
                {practised.reduce((n, r) => n + r.pts.length - r.missed.length, 0)}/{practised.reduce((n, r) => n + r.pts.length, 0)}
              </div>
              <div className="text-[11px] text-stone-500">key points covered</div>
            </div>
          </div>

          {tips.length > 0 && (
            <ul className="space-y-1 text-sm">
              {tips.map((t, k) => (
                <li key={k}>• {t}</li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.i} className="rounded-xl border border-stone-200 p-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>
                    {r.i + 1}. {(slides[r.i].title || '').replace(/\*/g, '').slice(0, 60)}
                    {slides[r.i].presenter ? <span className="font-normal text-stone-500"> · {slides[r.i].presenter}</span> : null}
                  </span>
                  <span className="text-stone-500 font-normal">
                    {r.s.seconds >= 3 ? `${fmt(r.s.seconds)}${r.wpm ? ` · ${r.wpm} wpm` : ''}` : 'skipped'}
                  </span>
                </div>
                {r.s.seconds >= 3 && r.missed.length > 0 && <div className="mt-1 text-amber-700">Missed: {r.missed.join(' · ')}</div>}
                {r.s.seconds >= 3 && r.reading && <div className="mt-0.5 text-red-600">Read word-for-word from the slide — explain it in your own words</div>}
                {r.s.seconds >= 3 && Object.keys(r.s.fillers).length > 0 && (
                  <div className="mt-0.5 text-stone-500">
                    Fillers: {Object.entries(r.s.fillers).map(([k, v]) => `"${k}" ×${v}`).join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="text-[11px] text-stone-500">
            🔒 No audio was recorded. Your browser turned your speech into text for this report only, and it's thrown away when you close it.
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- button + live strip
  return (
    <div className="fixed right-4 z-[70] flex flex-col items-end gap-2" style={{ bottom }} onClick={stopClicks} onMouseMove={stopClicks} onKeyDown={stopClicks}>
      {error && <div className="max-w-xs rounded-xl bg-red-600 text-white text-xs px-3 py-2">{error}</div>}
      {on && live && <div className="max-w-sm truncate rounded-xl bg-white text-stone-900 text-sm px-3 py-1.5 italic shadow-lg border border-stone-200">“{live}”</div>}
      {on && (
        <div className={`rounded-xl text-xs px-3 py-1.5 transition-colors ${flash ? 'bg-amber-400 text-black' : 'bg-white text-stone-900'} shadow-lg border border-stone-200 text-sm`}>
          {flash ? `Filler: ${flash}` : Object.keys(liveFillers).length ? `Fillers so far: ${Object.entries(liveFillers).map(([k, v]) => `${k} ×${v}`).join(' · ')}` : 'No filler words yet 👍'}
        </div>
      )}
      {!on && presenters.length > 1 && onSolo && (
        <select
          value={solo || ''}
          onChange={(e) => onSolo(e.target.value || null)}
          className="rounded-xl bg-white text-stone-900 text-xs font-semibold px-2 py-1.5 border border-stone-200 shadow-lg"
          title="Practise only your part: the other members' slides are skipped"
        >
          <option value="">Whole group</option>
          {presenters.map((p) => (
            <option key={p} value={p}>
              Only {p}'s part
            </option>
          ))}
        </select>
      )}
      {!Rec ? (
        <div className="rounded-2xl bg-white text-stone-900 text-xs px-3 py-2 shadow-lg border border-stone-200" title="Voice practice needs Chrome, Edge or Safari">
          🎙 Voice practice needs Chrome, Edge or Safari
        </div>
      ) : on ? (
        <button onClick={stop} className="flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2 shadow-lg">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          Listening… <Square className="w-3.5 h-3.5" /> Stop & see report
        </button>
      ) : (
        <button
          onClick={start}
          className="flex items-center gap-2 rounded-2xl bg-white hover:bg-stone-100 text-stone-900 text-xs font-semibold px-4 py-2 shadow-lg border border-stone-200"
          title="Rehearse out loud — get pace, filler words and missed points. Nothing is recorded."
        >
          <Mic className="w-4 h-4" /> Practice with voice
        </button>
      )}
    </div>
  );
};
