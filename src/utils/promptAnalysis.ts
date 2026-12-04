// Rule-based prompt analysis, shared by the browser (live "detected" preview)
// and the server (hard enforcement of slide count + headings).
// Gemini also analyses the prompt on the server; these rules are the safety net
// so explicit instructions like "7 slides" or "headings: A, B, C" are never missed.

import type { SlideKind } from '../types/presentation';

/** A slide format the user asked for, e.g. "a comparison slide" or "slide 3 as a timeline". */
export interface FormatRequest {
  slide: number | null; // 1-based position if the user said which slide, else null (AI places it)
  kind: SlideKind;
  about: string; // what that slide should be about, if the user said
  phrase: string; // the user's own words, shown back to them in the checks
}

export interface LocalPromptAnalysis {
  slideCount: number | null; // explicit count found in the prompt
  headings: string[]; // headings the user explicitly asked for, in order
  mustInclude: string[]; // other explicit "include X" requests
  topic: string; // best guess at the subject
  formats: FormatRequest[]; // slide formats the user explicitly asked for
  talkMinutes: number | null; // "7-10 minute presentation" -> 8.5
}

/** "7-10 minutes", "a 10 minute talk", "5 min presentation" -> minutes (average of a range). */
export function detectTalkMinutes(text: string): number | null {
  const range = text.match(/\b(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:min|mins|minute|minutes)\b/i);
  if (range) {
    const a = +range[1], b = +range[2];
    if (a > 0 && b >= a && b <= 90) return (a + b) / 2;
  }
  const one = text.match(/\b(\d{1,2})[\s-]*(?:min|mins|minute|minutes)\b/i);
  if (one && +one[1] > 0 && +one[1] <= 90) return +one[1];
  return null;
}

/** About one slide per minute, plus a cover. */
export function slidesForMinutes(minutes: number): number {
  return Math.max(3, Math.min(MAX_SLIDES, Math.round(minutes * 0.9) + 1));
}

export const SLIDE_KINDS: SlideKind[] = ['hero', 'story', 'pillars', 'metrics', 'timeline', 'quote', 'comparison', 'grid', 'statement', 'graph'];

/** Plain-English names, used in prompts to Gemini and in the UI. */
export const KIND_LABELS: Record<SlideKind, string> = {
  hero: 'title / cover slide',
  story: 'text + photo',
  pillars: '3 key points',
  metrics: 'stats & chart',
  timeline: 'timeline / process / steps',
  quote: 'quote',
  comparison: 'comparison (A vs B, pros & cons, before & after)',
  grid: 'grid of 4-6 cards (SWOT, agenda, features, team, FAQ)',
  statement: 'one big bold statement',
  graph: 'economics graph (supply & demand, shifts, elasticity, price ceiling/floor, tax, surplus, cost curves, perfect competition, monopoly, externality, PPF)',
};

// Order matters: the first match wins, so specific formats come before broad ones.
const KIND_WORDS: [SlideKind, RegExp][] = [
  ['graph', /\b(supply (?:and|&) demand|demand curves?|supply curves?|equilibrium|elasticity|price (?:ceiling|floor)|deadweight|consumer surplus|producer surplus|cost curves?|marginal cost|average (?:total )?cost|perfect(?:ly)? competition|monopoly|externalit\w*|production possibilit\w*|ppf|econ(?:omics?)? (?:graph|diagram)s?)\b/i],
  ['grid', /\b(swot|agenda|table of contents|contents|2\s*x\s*2|matrix|grid|meet the team|team|faq|q\s*&\s*a|features?|benefits?|checklist|cards?)\b/i],
  ['comparison', /\b(compar\w*|vs\.?|versus|pros?\s*(?:and|&|\/)\s*cons?|before\s*(?:and|&|\/)\s*after|side[-\s]?by[-\s]?side|differences?|contrast\w*|two columns?)\b/i],
  ['timeline', /\b(timeline|road\s*map|history|process|steps?|step[-\s]by[-\s]step|phases?|milestones?|how[-\s]to|journey|evolution|stages?|flow\s*chart|workflow)\b/i],
  ['metrics', /\b(stats?|statistics|data|numbers|charts?|graphs?|kpis?|metrics|figures|by the numbers|percentages?)\b/i],
  ['quote', /\b(quotes?|quotation|testimonials?)\b/i],
  ['statement', /\b(statement|big idea|key message|mission|thesis|hook|one[-\s]liner|big text|takeaway)\b/i],
  ['pillars', /\b(pillars?|three key|3 key|key points|three points|3 points)\b/i],
  ['hero', /\b(title|cover|opening|intro(?:duction)?)\b/i],
  ['story', /\b(image|photo|picture|story|case study|example)\b/i],
];

export function classifyKind(phrase: string): SlideKind | null {
  for (const [kind, re] of KIND_WORDS) if (re.test(phrase)) return kind;
  return null;
}

// Headings that clearly name a format ("SWOT Analysis", "Pros and Cons", "Timeline") pick that format.
const HEADING_KIND_WORDS: [SlideKind, RegExp][] = [
  ['grid', /\b(swot|agenda|faq|meet the team|table of contents)\b/i],
  ['comparison', /\b(pros?\s*(?:and|&|\/)\s*cons?|before\s*(?:and|&|\/)\s*after|vs\.?|versus|comparison)\b/i],
  ['timeline', /\b(timeline|road\s*map|step[-\s]by[-\s]step|milestones)\b/i],
  ['metrics', /\b(by the numbers|key stats|statistics|in numbers)\b/i],
  ['quote', /\b(quote|testimonials?)\b/i],
];

export function kindFromHeading(heading: string): SlideKind | null {
  for (const [kind, re] of HEADING_KIND_WORDS) if (re.test(heading)) return kind;
  return null;
}

function detectFormats(text: string): FormatRequest[] {
  const found: FormatRequest[] = [];
  const add = (slide: number | null, phrase: string, about = '') => {
    const kind = classifyKind(phrase);
    if (!kind) return;
    if (found.some((f) => f.kind === kind && f.slide === slide && (slide !== null || f.phrase === phrase.trim()))) return;
    found.push({ slide, kind, about: about.trim().slice(0, 120), phrase: phrase.trim().slice(0, 80) });
  };

  // 1) "slide 3 should be a timeline", "make slide 4 a comparison of X and Y", "slide 2 as a SWOT"
  const positional = /\bslide\s*(\d{1,2})\s+(?:should\s+be|must\s+be|will\s+be|needs?\s+to\s+be|is|as|=|in|with|using|into)\s+(?:a|an|the)?\s*([^.,;\n]{2,80})/gi;
  for (const m of text.matchAll(positional)) {
    const phrase = m[2];
    const about = (phrase.match(/\b(?:of|on|about|for|between|comparing|showing)\s+(.+)$/i) || [])[1] || '';
    add(parseInt(m[1], 10), phrase.replace(/\b(?:of|on|about|for|between|comparing|showing)\s+.+$/i, ''), about);
  }
  // "make slide 4 a comparison"
  for (const m of text.matchAll(/\b(?:make|turn|have)\s+slide\s*(\d{1,2})\s+(?:a|an|the|into)\s+([^.,;\n]{2,60})/gi)) add(parseInt(m[1], 10), m[2]);

  // 2) "a comparison slide (comparing X and Y)", "2 timeline slides", "a pros and cons slide about X"
  const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, '1': 1, '2': 2, '3': 3 };
  // Words that end the look-back: the format name sits between one of these and the word "slide"
  const STOP = /^(a|an|one|two|three|1|2|3|the|and|or|include|including|includes|with|add|make|also|plus|then|need|want|have|has|use|some|another|final|last|first|\d+)$/i;
  for (const m of text.matchAll(/\b(slides?|layouts?)\b/gi)) {
    const lead = text.slice(0, m.index).split(/[,.;:!?\n()]/).pop() || '';
    const words = lead.trim().split(/\s+/).filter(Boolean);
    const picked: string[] = [];
    let count = 'a';
    for (let w = words.length - 1; w >= 0 && picked.length < 5; w--) {
      if (STOP.test(words[w])) {
        count = words[w];
        break;
      }
      picked.unshift(words[w]);
    }
    const phrase = picked.join(' ');
    if (!phrase || /^slide/i.test(phrase) || !classifyKind(phrase)) continue;
    const after = text.slice((m.index || 0) + m[0].length, (m.index || 0) + m[0].length + 140);
    const about = ((after.match(/^\s*(?:about|on|for|comparing|that compares|showing|that shows|covering|of|with)\s+([^.;\n]+)/i) || [])[1] || '')
      .split(/,?\s+and\s+(?:a|an|one|two|the)\s+|,\s*(?:a|an)\s+/i)[0];
    const times = Math.min(3, NUM[count.toLowerCase()] || 1);
    const before = found.length;
    add(null, phrase, about);
    if (found.length > before) {
      // "two timeline slides" -> two separate requests
      for (let k = 1; k < times; k++) found.push({ ...found[found.length - 1] });
    }
  }

  // 3) "a slide comparing X and Y", "one slide showing the steps to X"
  // Only the first few words decide the format, so the topic itself ("data privacy") can't trigger one.
  const verbs = /\b(?:a|an|one)\s+slide\s+(?:that\s+)?(compar\w*|contrast\w*|show\w*|list\w*|walk\w*|with|breaking down)\s+([^.;\n]{3,100})/gi;
  for (const m of text.matchAll(verbs)) {
    const lead = `${m[1]} ${m[2].split(/\s+/).slice(0, 4).join(' ')}`;
    add(null, lead, m[2]);
  }

  return found.slice(0, 12);
}

export const MIN_SLIDES = 1;
export const MAX_SLIDES = 30;

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, 'twenty-five': 25, thirty: 30,
};

export function clampSlides(n: number): number {
  return Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, Math.round(n)));
}

function detectSlideCount(text: string): number | null {
  const digit = text.match(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:slides?|slide\s*deck|pages?|page\s*deck)\b/i);
  if (digit) return clampSlides(parseInt(digit[1], 10));
  const word = text.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|twenty-five|thirty)\s*(?:-|\s)?\s*(?:slides?|pages?)\b/i
  );
  if (word) return clampSlides(NUMBER_WORDS[word[1].toLowerCase()]);
  const ofSlides = text.match(/\b(?:slide count|number of slides|total slides|slides total)\s*(?:[:=]|of|should be|to be|is)?\s*(\d{1,2})\b/i);
  if (ofSlides) return clampSlides(parseInt(ofSlides[1], 10));
  return null;
}

function cleanHeading(h: string): string {
  return h
    .replace(/^\s*(?:slide\s*\d+\s*[:.\-–—)]|\d+\s*[.)\-–—:]|[-*•▪●◦]|\(?[a-z]\))\s*/i, '')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.;,]+$/, '')
    .trim();
}

function splitList(raw: string): string[] {
  let body = raw.trim();
  // Stop at the end of the list sentence if more instructions follow on the same line
  const stop = body.search(/\.\s+(?:make|use|include|keep|add|please|also|the\s|it\s|i\s|and make|each|every)/i);
  if (stop > 0) body = body.slice(0, stop);
  let parts: string[];
  if (/\n/.test(body)) {
    parts = body.split(/\n+/);
  } else if (/\d+\s*[.)]\s+\S/.test(body) && (body.match(/\d+\s*[.)]\s+/g) || []).length >= 2) {
    parts = body.split(/\s*\d+\s*[.)]\s+/);
  } else if (body.includes(';')) {
    parts = body.split(';');
  } else if (body.includes('|')) {
    parts = body.split('|');
  } else if (body.includes(',')) {
    // Commas separate headings; "and" inside a heading ("Pros and Cons") is kept
    parts = body.split(/,\s*(?:and\s+|&\s+)?/);
    // "Causes, Effects and Solutions" -> the last item is two headings,
    // but "Pros and Cons of X" / "Before and After" stay as one
    const last = parts[parts.length - 1] || '';
    const pair = last.match(/^(.+?)\s+(?:and|&)\s+([A-Z].*)$/);
    if (pair && !/\b(of|for|in|on|to)\b/i.test(last) && !/^(pros?|before|supply|q|risks?|strengths?|dos?|rights?)$/i.test(pair[1].trim())) {
      parts.splice(parts.length - 1, 1, pair[1], pair[2]);
    }
  } else {
    parts = body.split(/\s+(?:and|&)\s+(?=[A-Z"“'])/);
  }
  return parts.map(cleanHeading).filter((p) => p.length > 0 && p.length <= 90);
}

function detectHeadings(text: string): string[] {
  // 1) "Slide 1: Intro, Slide 2: Market ..." / one per line
  const perSlide = Array.from(text.matchAll(/slide\s*(\d{1,2})\s*(?:[:.\-–—)]|is|should be|=)\s*["“]?([^\n,;"”]+?)["”]?(?=\s*(?:[,;\n]|slide\s*\d|$))/gi));
  if (perSlide.length >= 2) {
    return perSlide
      .sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10))
      .map((m) => cleanHeading(m[2]))
      .filter(Boolean);
  }

  // 2) "... these headings: A, B, C" / "with the following sections:\n- A\n- B"
  const listIntro = text.match(
    /(?:headings?|headers?|titles?|sections?|topics?|slide titles?|agenda|outline|following(?:\s+slides)?|these(?:\s+slides)?)\s*(?:are|should be|like|as follows|in this order|in order)?\s*[:\-–—]\s*([\s\S]+)$/i
  );
  if (listIntro) {
    const items = splitList(listIntro[1]);
    if (items.length >= 2) return items;
  }

  // 3) "headings X, Y and Z" without colon
  const noColon = text.match(/(?:headings?|titles?|sections?)\s+(?:of|called|named|like)?\s*["“]([^"”]+)["”](?:\s*,\s*["“]([^"”]+)["”])+/i);
  if (noColon) {
    const quoted = Array.from(noColon[0].matchAll(/["“]([^"”]+)["”]/g)).map((m) => cleanHeading(m[1]));
    if (quoted.length >= 2) return quoted;
  }

  // 3b) "with headings Causes, Effects and Solutions" (no colon, capitalised list)
  const bare = text.match(/(?:headings?|headers?|sections?|slide titles?)\s+(?:of\s+|called\s+|named\s+|like\s+)?([A-Z][^.\n]*?(?:,|\s(?:and|&)\s)[^.\n]*)/);
  if (bare) {
    const items = splitList(bare[1]);
    if (items.length >= 2 && items.every((i) => i.split(/\s+/).length <= 7)) return items;
  }

  // 4) Multi-line prompt with a bullet / numbered list
  const lines = text.split(/\n+/).map((l) => l.trim());
  const listLines = lines.filter((l) => /^(?:\d+\s*[.)\-:]|[-*•▪●])\s+\S/.test(l));
  if (listLines.length >= 2) return listLines.map(cleanHeading).filter(Boolean);

  // 5) Several quoted phrases
  const quotes = Array.from(text.matchAll(/["“]([^"”]{2,80})["”]/g)).map((m) => cleanHeading(m[1]));
  if (quotes.length >= 3) return quotes;

  return [];
}

function detectMustInclude(text: string): string[] {
  const found: string[] = [];
  const re = /\b(?:include|mention|cover|add|talk about|make sure (?:to|it) (?:include|has|covers?))\s+(?:a|an|the|some)?\s*([^.;\n]{3,80})/gi;
  for (const m of text.matchAll(re)) {
    const item = m[1].replace(/\s+(?:and|with)\s+(?:these|the following)\s+headings?.*$/i, '').trim();
    if (item && !/^(these|the following)\b/i.test(item)) found.push(item);
  }
  return found.slice(0, 6);
}

function detectTopic(text: string): string {
  const about = text.match(/\b(?:about|on|regarding|covering|for)\s+([^.,;:\n]{3,100}?)(?=\s+(?:and|with|using|that|which|in\s+\d|for\s+(?:my|a|an|the))\b|[.,;:\n]|$)/i);
  if (about) return about[1].trim();
  return text
    .replace(/\b(create|make|generate|build|give)\s+(me\s+)?(a|an)?\s*/i, '')
    .replace(/\b\d+\s*-?\s*slides?\b/i, '')
    .replace(/\b(ppt|powerpoint|presentation|deck|slideshow)\b/gi, '')
    .split(/[.\n]/)[0]
    .trim()
    .slice(0, 100);
}

export function analyzePromptLocally(prompt: string): LocalPromptAnalysis {
  const text = (prompt || '').trim();
  return {
    slideCount: detectSlideCount(text),
    headings: detectHeadings(text),
    mustInclude: detectMustInclude(text),
    topic: detectTopic(text),
    formats: detectFormats(text),
    talkMinutes: detectTalkMinutes(text),
  };
}

/**
 * Decide the required format of each planned slide.
 * Priority: user said "slide N as X" > heading clearly names a format > unplaced requests
 * ("a comparison slide") are left for the planner, which must place them.
 */
export function buildFormatPlan(plan: (string | null)[], formats: FormatRequest[]): { kinds: (SlideKind | null)[]; unplaced: FormatRequest[] } {
  const kinds: (SlideKind | null)[] = plan.map((h) => (h ? kindFromHeading(h) : null));
  const unplaced: FormatRequest[] = [];
  for (const f of formats) {
    if (f.slide && f.slide >= 1 && f.slide <= plan.length) kinds[f.slide - 1] = f.kind;
    else unplaced.push(f);
  }
  // Drop unplaced requests already satisfied by a heading ("SWOT Analysis" heading + "a SWOT slide")
  const remaining = [...kinds];
  const stillNeeded = unplaced.filter((f) => {
    const i = remaining.indexOf(f.kind);
    if (i >= 0 && plan[i] && kindFromHeading(plan[i]!) === f.kind) {
      remaining[i] = null;
      return false;
    }
    return true;
  });
  return { kinds, unplaced: stillNeeded };
}

/** Normalised comparison used to check that headings were followed exactly. */
export function sameHeading(a: string, b: string): boolean {
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return n(a) === n(b);
}

/**
 * Build the exact list of slide titles (null = Gemini chooses the title).
 * - headings.length === count  -> every slide uses a heading, in order
 * - headings.length  >  count  -> count grows to fit every heading (headings win)
 * - headings.length  <  count  -> headings keep their order; extra slides are free
 *   (a title slide is added first if there is room and the first heading isn't an intro)
 */
export function buildSlidePlan(count: number, headings: string[]): (string | null)[] {
  const total = Math.max(count, headings.length);
  if (headings.length === 0) return Array.from({ length: total }, () => null);
  if (headings.length === total) return [...headings];

  const plan: (string | null)[] = [];
  let free = total - headings.length;
  const firstIsIntro = /^(title|intro|introduction|overview|agenda|welcome|cover)/i.test(headings[0]);
  if (free > 0 && !firstIsIntro) {
    plan.push(null); // title / opening slide
    free--;
  }
  const lastIsClosing = /(conclusion|summary|thank|questions|q&a|closing|wrap|next steps|recap)/i.test(headings[headings.length - 1]);
  const reserveEnd = free > 0 && !lastIsClosing ? 1 : 0;
  free -= reserveEnd;
  // Spread remaining free slides evenly between headings
  const gaps = headings.length; // a free slide can follow each heading
  headings.forEach((h, i) => {
    plan.push(h);
    const extra = Math.floor(free / gaps) + (i < free % gaps ? 1 : 0);
    for (let k = 0; k < extra; k++) plan.push(null);
  });
  if (reserveEnd) plan.push(null);
  return plan.slice(0, total);
}
