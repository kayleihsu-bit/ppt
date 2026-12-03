// Builds the APA reference list for a deck's Sources slide. It's worked out from the deck
// each time it's shown or exported, so changing a photo updates the list by itself.
// *Text between stars* is italic.
import type { Slide, DeckBrand } from '../types/presentation';

export const SOURCES_TITLE = 'Sources';

export const isSourcesSlide = (s?: Pick<Slide, 'layout'> | null) => !!s && s.layout === 'references';

/** Course file name → a clean title without IDs, emails or file extension. */
export function cleanFileTitle(name: string): string {
  return (
    name
      .replace(/\.(pptx|docx|pdf|txt|md)$/i, '')
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '')
      .replace(/\b[Aa]0\d{6,8}\b|\b\d{7,}\b/g, '')
      .replace(/[_]+/g, ' ')
      .replace(/\s*-\s*/g, ' – ')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s–]+|[\s–]+$/g, '')
      .trim() || 'Course notes'
  );
}

const fileType = (name: string) =>
  /\.pptx$/i.test(name) ? 'Lecture slides' : /\.pdf$/i.test(name) ? 'Course reading' : /\.docx$/i.test(name) ? 'Course document' : 'Course notes';

const strip = (s: string) => s.replace(/\*/g, '').trim();
const sentence = (s: string) => {
  const t = strip(s).replace(/[.\s]+$/, '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/** One APA 7 reference per source used in the deck, sorted A–Z. */
export function buildReferences(slides: Slide[], brand?: DeckBrand | null, now = new Date()): string[] {
  const refs = new Map<string, string>();
  const year = now.getFullYear();

  // Photos (one entry per distinct photo)
  for (const s of slides) {
    if (isSourcesSlide(s) || !s.imageUrl || s.visualMode === '3d-model') continue;
    const key = s.imageLink || s.imageUrl;
    if (refs.has(key)) continue;
    let author = strip(s.imageCredit || '');
    let site = strip(s.imageSource || '');
    if (/built-in library/i.test(author) || site === 'Library') {
      author = 'Unsplash';
      site = 'Unsplash';
    }
    if (!site && /unsplash\.com/.test(key)) site = 'Unsplash';
    if (!site && /pexels\.com/.test(key)) site = 'Pexels';
    if (!site && /wikimedia\.org/.test(key)) site = 'Wikimedia Commons';
    const what = sentence(s.imageCaption || s.imageKeyword || s.visualSubject || s.title) || 'Untitled';
    const src = `${site || 'Stock photo'}. ${key}`;
    // APA: with no named photographer, the title moves to the author position
    refs.set(key, author && author !== site ? `${author}. (n.d.). *${what}* [Photograph]. ${src}` : `*${what}* [Photograph]. (n.d.). ${src}`);
  }

  // Brand logo
  if (brand?.logoUrl) {
    const site = /wikimedia\.org/.test(brand.logoUrl) ? 'Wikimedia Commons' : 'Company website';
    refs.set(brand.logoUrl, `${strip(brand.name)}. (n.d.). *${strip(brand.name)} logo* [Logo]. ${site}. ${brand.logoUrl}`);
  }

  // The student's course material (titles only — the files themselves are never kept)
  const courseFiles = slides.find(isSourcesSlide)?.sources?.courseFiles || [];
  for (const f of courseFiles) {
    refs.set(`course:${f}`, `*${sentence(cleanFileTitle(f))}* [${fileType(f)}]. (n.d.). Course material.`);
  }

  // The AI tool that drafted the text (APA guidance for generative AI)
  refs.set('ai:gemini', `Google. (${year}). *Gemini* [Large language model]. https://gemini.google.com`);

  return [...refs.values()].sort((a, b) => strip(a).localeCompare(strip(b), undefined, { sensitivity: 'base' }));
}

export const SOURCES_NOTES =
  'Sources slide (APA 7). Before you submit: add your instructor’s name and the date to any course-material entries, and add any books, articles or websites you used yourself. Photo credits update automatically when you change a photo.';

/** The Sources slide added to the end of a new deck. */
export function makeSourcesSlide(courseFileNames: string[]): Slide {
  return {
    id: `sources-${Date.now().toString(36)}`,
    title: SOURCES_TITLE,
    eyebrow: 'References',
    subtitle: 'APA 7th edition',
    content: '',
    bulletPoints: [],
    metrics: [],
    quote: { text: '', author: '', role: '' },
    layout: 'references',
    threeArchetype: 'serene-arch' as Slide['threeArchetype'],
    threeSettings: { material: 'pearl', cameraAngle: 'cinematic', animationSpeed: 0.8, wireframe: false, exploded: 0 } as Slide['threeSettings'],
    speakerNotes: SOURCES_NOTES,
    transition: 'glass-fade' as Slide['transition'],
    visualMode: 'clean-graphic',
    sources: { courseFiles: courseFileNames.map((n) => n.slice(0, 100)) },
  };
}

/** Split "*italic* plain" into parts for rendering. */
export function italicParts(ref: string): { text: string; italic: boolean }[] {
  return ref
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((p) => (p.startsWith('*') && p.endsWith('*') ? { text: p.slice(1, -1), italic: true } : { text: p, italic: false }));
}
