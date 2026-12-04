// Group-presentation helpers: each member's colour, their slides, and "practise my part only" navigation.
import type { Slide } from '../types/presentation';

export const PRESENTER_COLORS = ['#E11D48', '#2563EB', '#059669', '#D97706', '#7C3AED', '#0891B2', '#DB2777', '#65A30D'];

/** Presenters in speaking order (from the deck, or worked out from the slides). */
export function presenterList(slides: Slide[], presenters?: string[]): string[] {
  if (presenters?.length) return presenters;
  return [...new Set(slides.map((s) => s.presenter).filter(Boolean) as string[])];
}

export function presenterColor(name: string | undefined, list: string[]): string {
  const i = name ? list.indexOf(name) : -1;
  return PRESENTER_COLORS[(i < 0 ? 0 : i) % PRESENTER_COLORS.length];
}

/** Slide numbers (0-based) a member presents. */
export const memberSlides = (slides: Slide[], name: string) => slides.map((s, i) => (s.presenter === name ? i : -1)).filter((i) => i >= 0);

/** Next slide in a direction; in solo practice, skip the other members' slides. */
export function stepSlide(slides: Slide[], from: number, dir: 1 | -1, solo?: string | null): number {
  if (!solo) return Math.max(0, Math.min(slides.length - 1, from + dir));
  for (let k = from + dir; k >= 0 && k < slides.length; k += dir) if (slides[k].presenter === solo) return k;
  return from;
}

/** "12 to 15 minutes", "10-12 min", "8 minutes" in rubric text → the target length (middle of a range). */
export function rubricMinutes(text: string): { minutes: number; label: string } | null {
  const t = (text || '').replace(/–|—/g, '-');
  const range = t.match(/(\d{1,2}(?:\.\d)?)\s*(?:to|-|and)\s*(\d{1,2}(?:\.\d)?)[\s-]*(?:min|mins|minutes?)\b/i);
  if (range) {
    const a = parseFloat(range[1]),
      b = parseFloat(range[2]);
    if (a > 0 && b >= a && b <= 90) return { minutes: (a + b) / 2, label: `${a}–${b} min` };
  }
  const one = t.match(/(\d{1,2}(?:\.\d)?)\s*[\s-]*(?:min|mins|minutes?)\b(?!\s*(?:late|early|over|under|before|after))/i);
  if (one) {
    const a = parseFloat(one[1]);
    if (a >= 2 && a <= 90) return { minutes: a, label: `${a} min` };
  }
  return null;
}
