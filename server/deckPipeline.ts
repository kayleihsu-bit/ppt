// The deck-writing pipeline: understand the prompt -> plan every slide -> write -> normalise.
// Kept separate from server.ts so the steps are easy to read and change.
import { rubricMinutes } from '../src/utils/group.ts';
import { ECON_GRAPH_TYPES, normaliseEconGraph, guessEconGraph } from '../src/utils/econGraphs.ts';
import {
  analyzePromptLocally,
  buildSlidePlan,
  buildFormatPlan,
  clampSlides,
  slidesForMinutes,
  sameHeading,
  classifyKind,
  MAX_SLIDES,
  SLIDE_KINDS,
  KIND_LABELS,
  type FormatRequest,
} from '../src/utils/promptAnalysis.ts';
import { THEME_LIST, THEME_MAP } from '../src/data/themes.ts';
import type { SlideKind, DeckStyle } from '../src/types/presentation.ts';
import { BRAND_ICONS } from '../src/types/presentation.ts';

/** Extra instructions per deck style, for both the planner and the writer. */
export const STYLE_RULES: Record<DeckStyle, { plan: string; write: string }> = {
  classic: { plan: '', write: '' },
  cinematic: {
    plan: `STYLE: CINEMATIC — like a movie trailer or Apple keynote. Every slide is a full-screen dramatic photo with very little text on top.
- Prefer formats: hero, statement, story, metrics (big headline numbers like "12K+", "98%"), timeline. Use comparison/grid only if the user asked.
- "imageSearchQuery" must first name the slide's CONCRETE subject (the thing the slide is about), then optionally one mood word: e.g. "cargo ship port aerial", "barista latte art closeup", "students lecture hall". Never just a mood or a landscape that isn't about the slide.`,
    write: `STYLE: CINEMATIC. Write like a movie trailer: titles 2-5 powerful words; content max 25 words; bullets max 3 with 2-4 word titles and one short line each; metric values short and punchy ("12K+", "45+", "98%", "$400B"). On "hero" slides give 2 bulletPoints (short labels like "Global Reach" with one line) and 3 headline metrics. No long sentences anywhere.`,
  },
  showcase: {
    plan: `STYLE: SHOWCASE — like a premium product website (Apple, Nike, a design studio). Bold minimal headlines, one hero subject per slide, a colour panel with specs.
- Prefer formats: hero, story, metrics (shown as spec lists: "Weight / 1.2 kg", "Price / $375"), grid, comparison.
- "imageSearchQuery" must name ONE concrete subject from THIS slide, ideally on a clean background (e.g. "black backpack studio", "espresso cup white background", "electric car studio"). The subject must match the slide's content.`,
    write: `STYLE: SHOWCASE. Write like a premium product page: titles 3-6 words, bold and confident; wrap the ONE most important word of each title in *asterisks* so it is highlighted (e.g. "Create your *own* backpack"). On "hero" slides the title is 2-4 short words (e.g. "New Style Arnold"). "subtitle" = short product-style name or label (2-4 words). content max 30 words. bulletPoints titles 1-3 words (they look like buttons/labels). metrics are specs: label = what it is, value = short figure.`,
  },
  morph: {
    plan: `STYLE: MORPH — a polished corporate template where a logo, contents tabs and a pinned photo glide from slide to slide.
- Slide 1 is a "hero" cover. Slide 2 MUST be a "grid" contents/agenda slide (title like "Contents" or "What We'll Cover") whose bulletPoints are the names of the main sections that follow. The last slide is a "statement".
- Middle slides are content slides; prefer story, pillars, metrics, timeline, comparison. Give each a short section name (2-3 words) as its "title".
- "imageSearchQuery": a clear, relevant photo of people, places or objects for THIS slide (it is shown as a pinned polaroid print).`,
    write: `STYLE: MORPH. Titles 2-5 words (they become tab labels). "subtitle" = a short line (3-6 words). content = 2-3 short sentences. Max 3 bulletPoints, 2-4 word titles with one short line. On the contents slide, bulletPoints are the section names in order with a one-line desc each.`,
  },
};

export type AskJson = (prompt: string | any[], validate: (d: any) => boolean, temperature?: number, prefer?: string) => Promise<any>;

const VALID_ARCHETYPES = ['sculpted-ribbon', 'organic-bloom', 'crystalline-gem', 'serene-arch', 'harmony-globe', 'fluid-wave'];
const VALID_MATERIALS = ['champagne', 'rose-quartz', 'sage', 'alabaster', 'pearl', 'terracotta'];
const VALID_TRANSITIONS = ['glass-fade', 'depth-zoom', 'parallax-orbit', 'isometric-reveal', 'cube-flip'];

// ---------------------------------------------------------------------------
// STEP 1: Understand the prompt (rules + Gemini) and lock in the requirements
// ---------------------------------------------------------------------------
export interface DeckRequirements {
  topic: string;
  deckTitle: string;
  deckSubtitle: string;
  audience: string;
  tone: string;
  colourHint: string;
  slideCount: number;
  slideCountSource: 'prompt' | 'selector' | 'talk' | 'default';
  headings: string[];
  mustInclude: string[];
  plan: (string | null)[];
  /** Format each slide MUST use (null = planner decides). */
  kinds: (SlideKind | null)[];
  /** Formats the user asked for without saying which slide ("a comparison slide"). */
  unplaced: FormatRequest[];
  formatRequests: FormatRequest[];
  /** Assignment rubric criteria the deck must cover (Rubric mode). */
  rubricCriteria: string[];
  /** Target talk length in minutes (time-based decks). */
  talkMinutes: number | null;
  /** Group mode: presenters in order. */
  presenters: string[];
  /** Short notes distilled from the student's own course files (this deck only, never stored). */
  courseDigest?: string;
  courseFiles?: number;
}

export interface CourseFile {
  name: string;
  kind: 'text' | 'pdf';
  text?: string;
  data?: string;
}

/**
 * Turn the student's course files into short study notes for this deck.
 * Personal info was already scrubbed from text files in the browser; this step also
 * tells the model to leave out anything personal (important for PDFs, which arrive as-is).
 */
export async function digestCourseMaterial(ask: AskJson, files: CourseFile[], topic: string): Promise<string> {
  const textPart = files
    .filter((f) => f.kind === 'text' && f.text)
    .map((f) => `===== ${f.name} =====\n${f.text}`)
    .join('\n\n')
    .slice(0, 80000);
  const parts: any[] = [
    {
      text: `These are a student's OWN course materials (lecture slides, readings, notes). They are making a presentation on: "${topic}".
Extract only what that presentation needs, in the course's own words:
- key terms and definitions as THIS course defines them
- frameworks, models and theories taught
- examples, case studies, figures and data
- anything the instructor clearly emphasises

PRIVACY RULES (must follow):
- Do NOT include personal information: names of private people (students, TAs, the instructor), emails, phone numbers, ID numbers, grades, or anything confidential.
- Names of published authors, public figures, companies and organisations are fine.

Max 1200 words. Respond ONLY with JSON: { "digest": "..." }`,
    },
    ...files.filter((f) => f.kind === 'pdf' && f.data).map((f) => ({ inlineData: { mimeType: 'application/pdf', data: f.data } })),
    ...(textPart ? [{ text: textPart }] : []),
  ];
  try {
    const out = await ask([{ role: 'user', parts }], (d) => d && typeof d.digest === 'string' && d.digest.trim().length > 20, 0.2);
    return String(out.digest).slice(0, 9000);
  } catch (err: any) {
    // Never log the material itself
    console.warn('[API] Could not read the course material:', String(err?.message || err).slice(0, 160));
    return '';
  }
}

/** Extras from the prompt screen: rubric, talk length, group members. */
export interface DeckExtras {
  rubric?: string;
  talkMinutes?: number | null;
  presenters?: string[];
}

export async function analyzePrompt(ask: AskJson, userPrompt: string, selectorCount: number | null, fallbackAudience: string, extras: DeckExtras = {}): Promise<DeckRequirements> {
  const local = analyzePromptLocally(userPrompt);

  let gem: any = {};
  try {
    gem = await ask(
      `You read presentation requests and extract the user's EXACT requirements. Do not invent requirements.
USER REQUEST: """${userPrompt}"""
${extras.rubric ? `ASSIGNMENT INSTRUCTIONS / MARKING RUBRIC (from the user's course): """${extras.rubric.slice(0, 6000)}"""\n` : ''}
Slide formats available: ${SLIDE_KINDS.map((k) => `"${k}" = ${KIND_LABELS[k]}`).join('; ')}.

Return JSON:
{
  "topic": "the subject of the presentation in a few words",
  "deckTitle": "a strong, specific title for the deck (not generic)",
  "deckSubtitle": "one-line subtitle",
  "audience": "who it is for (use what the user said, else a sensible guess)",
  "tone": "tone/style the user asked for, else 'clear, confident and engaging'",
  "colourHint": "colours, mood or look the user asked for (e.g. 'dark and techy', 'blue'), else ''",
  "slideCount": number or null (ONLY if the user stated how many slides/pages),
  "explicitHeadings": ["only slide headings/titles/sections the user explicitly listed, copied word-for-word, in order; [] if none"],
  "formatRequests": [{ "slide": number or null (only if the user said which slide), "format": one of the formats above, "about": "what that slide is about, if said" }],
  "mustInclude": ["other specific things the user said must be included (e.g. 'pricing', 'sources'); [] if none"]${extras.rubric ? `,
  "rubricCriteria": ["each thing the rubric/instructions require the presentation to do or contain, as a short checklist item (max 12 words each, max 10 items), e.g. 'State a clear thesis', 'Cite at least 3 sources in APA'"]` : ''}
}
"formatRequests" lists ONLY slide types the user explicitly asked for (e.g. "a slide comparing X and Y" -> comparison, "slide 3 should be a timeline" -> timeline, "a SWOT slide" -> grid). [] if none.`,
      (d) => d && typeof d === 'object',
      0.1,
      'gemini-flash-lite-latest' // quick job: use the lite model and save the main model's daily quota
    );
  } catch (err: any) {
    console.warn('[API] Prompt analysis by Gemini failed, using rule-based analysis only:', err?.message || err);
  }

  // Headings: explicit rule-based detection wins (exact wording); otherwise Gemini's explicit list
  const gemHeadings: string[] = Array.isArray(gem.explicitHeadings)
    ? gem.explicitHeadings.map((h: any) => String(h).trim()).filter(Boolean).slice(0, MAX_SLIDES)
    : [];
  const headings = local.headings.length ? local.headings.slice(0, MAX_SLIDES) : gemHeadings;

  // Slide count priority: number in the prompt > slide-count selector > number of headings > default 6
  let slideCount: number;
  let slideCountSource: DeckRequirements['slideCountSource'];
  const gemCount = Number(gem.slideCount);
  if (local.slideCount) {
    slideCount = local.slideCount;
    slideCountSource = 'prompt';
  } else if (Number.isFinite(gemCount) && gemCount > 0) {
    slideCount = clampSlides(gemCount);
    slideCountSource = 'prompt';
  } else if (selectorCount) {
    slideCount = clampSlides(selectorCount);
    slideCountSource = 'selector';
  } else if (extras.talkMinutes || local.talkMinutes || rubricMinutes(extras.rubric || '')) {
    // "a 7-10 minute presentation": about one slide per minute
    slideCount = slidesForMinutes(Number(extras.talkMinutes || local.talkMinutes || rubricMinutes(extras.rubric || '')?.minutes));
    slideCountSource = 'talk';
    // Group talks: a multiple of the group size, so everyone presents the same number of slides
    const m = (extras.presenters || []).filter((p) => String(p).trim()).length;
    if (m > 1) slideCount = Math.max(m, Math.min(MAX_SLIDES - (MAX_SLIDES % m), Math.round(slideCount / m) * m));
  } else if (headings.length) {
    slideCount = headings.length;
    slideCountSource = 'prompt';
  } else {
    slideCount = 6;
    slideCountSource = 'default';
  }

  // Format requests: rule-based first, then any extra ones Gemini understood
  const formatRequests: FormatRequest[] = [...local.formats];
  if (Array.isArray(gem.formatRequests)) {
    const gemReqs = gem.formatRequests
      .map((f: any) => ({
        kind: SLIDE_KINDS.includes(f?.format) ? (f.format as SlideKind) : classifyKind(String(f?.format || '')),
        slide: Number.isFinite(Number(f?.slide)) && Number(f.slide) > 0 ? Math.round(Number(f.slide)) : null,
        about: String(f?.about || '').slice(0, 120),
      }))
      .filter((f: any) => f.kind);
    for (const g of gemReqs) {
      const sameKind = formatRequests.filter((x) => x.kind === g.kind);
      if (g.slide) {
        if (sameKind.some((x) => x.slide === g.slide)) continue;
        const loose = sameKind.find((x) => x.slide === null);
        if (loose) loose.slide = g.slide; // Gemini worked out where the user wanted it
        else formatRequests.push({ slide: g.slide, kind: g.kind, about: g.about, phrase: KIND_LABELS[g.kind as SlideKind].split(' (')[0] });
      } else if (sameKind.length < gemReqs.filter((x: any) => x.kind === g.kind).length) {
        formatRequests.push({ slide: null, kind: g.kind, about: g.about, phrase: KIND_LABELS[g.kind as SlideKind].split(' (')[0] });
      }
    }
  }
  // Every requested format needs a slide: grow the deck if the user asked for more formats than slides
  const minNeeded = Math.max(headings.length, ...formatRequests.map((f) => f.slide || 0), formatRequests.length + 1);
  if (slideCountSource !== 'prompt' && slideCount < minNeeded) slideCount = clampSlides(minNeeded);

  const plan = buildSlidePlan(slideCount, headings);
  const { kinds, unplaced } = buildFormatPlan(plan, formatRequests);

  // Merge must-include items from both analyses, skipping near-duplicates ("a SWOT analysis" vs "SWOT analysis")
  const norm = (x: string) => x.toLowerCase().replace(/\b(a|an|the|some)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const overlap = (a: string, b: string) => {
    const A = new Set(a.split(' ').filter((w) => w.length > 2));
    const B = b.split(' ').filter((w) => w.length > 2);
    return B.length ? B.filter((w) => A.has(w)).length / B.length : 0;
  };
  const mustInclude: string[] = [];
  for (const item of [...(local.mustInclude || []), ...(Array.isArray(gem.mustInclude) ? gem.mustInclude.map(String) : [])]) {
    const k = norm(item);
    // "include a comparison slide" is a format request, not content
    if (/\bslides?\b/i.test(item) && classifyKind(item)) continue;
    if (k && !mustInclude.some((m) => norm(m).includes(k) || k.includes(norm(m)))) mustInclude.push(item.trim());
  }
  // Rubric criteria are checked separately, so don't repeat them as "Includes:" items
  const rubricNorm = (Array.isArray(gem.rubricCriteria) && extras.rubric ? gem.rubricCriteria : []).map((c: any) => norm(String(c)));
  for (let i = mustInclude.length - 1; i >= 0; i--) {
    const k = norm(mustInclude[i]);
    const allRubric = rubricNorm.join(' ');
    if (rubricNorm.some((r: string) => r.includes(k) || k.includes(r) || overlap(r, k) >= 0.6) || (allRubric && overlap(allRubric, k) >= 0.75)) mustInclude.splice(i, 1);
  }
  mustInclude.splice(8);

  return {
    topic: String(gem.topic || local.topic || userPrompt).slice(0, 160),
    deckTitle: String(gem.deckTitle || local.topic || userPrompt).slice(0, 120),
    deckSubtitle: String(gem.deckSubtitle || ''),
    audience: String(gem.audience || fallbackAudience),
    tone: String(gem.tone || 'clear, confident and engaging'),
    colourHint: String(gem.colourHint || ''),
    slideCount: plan.length,
    slideCountSource,
    headings,
    mustInclude,
    plan,
    kinds,
    unplaced,
    formatRequests,
    rubricCriteria: extras.rubric && Array.isArray(gem.rubricCriteria) ? gem.rubricCriteria.map((c: any) => String(c).trim().slice(0, 120)).filter(Boolean).slice(0, 10) : [],
    talkMinutes: Number(extras.talkMinutes) > 0 ? Number(extras.talkMinutes) : local.talkMinutes || rubricMinutes(extras.rubric || '')?.minutes || null,
    presenters: (extras.presenters || []).map((p) => String(p).trim().slice(0, 40)).filter(Boolean).slice(0, 8),
  };
}

// ---------------------------------------------------------------------------
// STEP 2: Plan the whole deck first (one call), so every slide has its own job
// ---------------------------------------------------------------------------
export interface BlueprintSlide {
  /** Rubric criteria this slide must satisfy. */
  rubric?: string[];
  title: string | null; // null = writer chooses
  kind: SlideKind;
  angle: string; // the one thing this slide says that no other slide says
  imageSearchQuery: string;
  required: boolean; // kind was required by the user
}

export interface Blueprint {
  themeId: string | null;
  /** Real brand behind the topic (for its logo), and an icon to use when there is none. */
  brand: { name: string; domain: string | null; icon: string; isBrand: boolean };
  slides: BlueprintSlide[];
  /** Which slide covers each rubric criterion. */
  rubricMap: { criterion: string; slide: number }[];
}

const VARIETY: SlideKind[] = ['story', 'pillars', 'metrics', 'comparison', 'timeline', 'grid', 'statement', 'story', 'quote'];

function themeMenu(style: DeckStyle = 'classic'): string {
  // Give the planner the real colours, not just names, so it can match the topic's mood.
  // Cinematic needs dark themes; Showcase needs light ones with a strong accent colour.
  const list = style === 'cinematic' ? THEME_LIST.filter((t) => t.isDark) : style === 'showcase' || style === 'morph' ? THEME_LIST.filter((t) => !t.isDark) : THEME_LIST;
  return list.map((t) => `${t.id} [${t.isDark ? 'dark' : 'light'} bg ${t.bg}, accent ${t.accent}, ${t.familyName}]`).join('; ');
}

export async function planDeck(ask: AskJson, req: DeckRequirements, userPrompt: string, pickTheme: boolean, style: DeckStyle = 'classic'): Promise<Blueprint> {
  const n = req.plan.length;
  const fixed = req.plan
    .map((t, i) => {
      const parts: string[] = [];
      if (t) parts.push(`title MUST be "${t}"`);
      if (req.kinds[i]) parts.push(`format MUST be "${req.kinds[i]}"`);
      return `  Slide ${i + 1}: ${parts.length ? parts.join(', ') : 'free'}`;
    })
    .join('\n');
  const unplaced = req.unplaced.length
    ? `The user ALSO asked for these slides; you MUST put each one on a "free" slide (pick the best position; respect words like "at the end" or "first" in the request):\n${req.unplaced
        .map((f) => `  - a "${f.kind}" slide${f.about ? ` about ${f.about}` : ''} (user wrote: "${f.phrase}")`)
        .join('\n')}\n`
    : '';

  let data: any = null;
  try {
    data = await ask(
      `You are a world-class presentation designer planning a ${n}-slide deck. Plan BEFORE anyone writes.

USER REQUEST: """${userPrompt}"""
TOPIC: ${req.topic}
AUDIENCE: ${req.audience}
TONE: ${req.tone}
${req.mustInclude.length ? `MUST INCLUDE: ${req.mustInclude.join('; ')}\n` : ''}
${req.courseDigest ? `COURSE MATERIAL (from the student's own class — build on its terms, frameworks, definitions and examples; where it differs from general knowledge, follow the course):\n${req.courseDigest}\n\n` : ''}SLIDE FORMATS (choose per slide):
${SLIDE_KINDS.map((k) => `  - "${k}": ${KIND_LABELS[k]}`).join('\n')}

FIXED BY THE USER:
${fixed}
${unplaced}
${STYLE_RULES[style].plan ? `${STYLE_RULES[style].plan}
` : ''}
PLANNING RULES:
1. Exactly ${n} slides. Keep every fixed title and fixed format.
2. Choose the format that fits the CONTENT: two options/sides -> comparison; order/history/steps -> timeline; numbers -> metrics; 4+ parallel items -> grid; a single powerful idea -> statement; an ECONOMICS idea (demand, supply, prices, elasticity, costs, competition, monopoly, government policy, externalities) -> graph. For economics topics include 1-3 graph slides, each with a different graph.
3. Variety: never use the same format on more than 2 slides in a row; use at least 4 different formats when the deck has 6+ slides (unless the user fixed them).
4. "angle": one sentence saying the specific point THIS slide makes. No two slides may make the same point. Be concrete (names, numbers, places, examples), never vague.
5. "title" for free slides: a specific, punchy headline that states the point (e.g. "Drip Brews 4x More Cups per Hour"), not a label like "Overview" or "Key Points".
6. Slide 1 opens the story with a hook; the last slide lands it (a takeaway, call to action or big statement).
7. "imageSearchQuery": 2-5 plain words for a stock photo that shows THIS slide's specific subject — a concrete thing, person, place or action from the slide, not an abstract idea (e.g. "barista pouring espresso shot", not "success growth"). Every slide's photo should be different.
${pickTheme ? `8. "themeId": pick the ONE theme whose colours and mood best match the topic${req.colourHint ? ` and the user's look ("${req.colourHint}")` : ''} (think about the subject's REAL colours: coffee -> warm browns/cream, ocean -> blues, forest/nature -> greens, tech -> dark neon, luxury -> black & gold, kids -> playful, history/school -> academic; never pink for a topic that isn't pink). Themes: ${themeMenu(style)}\n` : ''}
BRAND: if the topic is about a specific company, product, organisation, school, team or country, give its exact name and official website domain (e.g. {"name": "McDonald's", "domain": "mcdonalds.com", "isBrand": true}); otherwise {"name": "<short topic name>", "domain": null, "isBrand": false}. Also pick "icon" from: ${BRAND_ICONS.join(', ')} — the one that best represents the topic.
${req.rubricCriteria.length ? `ASSIGNMENT RUBRIC — the user is graded on these, so EVERY criterion must be clearly covered by at least one slide (plan a slide for it if needed):
${req.rubricCriteria.map((c, k) => `  R${k + 1}. ${c}`).join('\n')}
Return "rubricMap": [{ "criterion": <number, e.g. 1 for R1>, "slide": <slide number> }] covering every criterion.\n` : ''}Respond ONLY with JSON:
{ ${pickTheme ? '"themeId": "...", ' : ''}"brand": { "name": "...", "domain": "... or null", "isBrand": true, "icon": "..." },${req.rubricCriteria.length ? ' "rubricMap": [ { "criterion": 1, "slide": 3 } ],' : ''} "slides": [ { "title": "...", "kind": "...", "angle": "...", "imageSearchQuery": "..." } ] }`,
      (d) => d && Array.isArray(d.slides) && d.slides.length > 0,
      0.8
    );
  } catch (err: any) {
    console.warn('[API] Deck planning failed, using a default plan:', err?.message || err);
  }

  const raw: any[] = Array.isArray(data?.slides) ? data.slides : [];
  const slides: BlueprintSlide[] = req.plan.map((fixedTitle, i) => {
    const r = raw[i] || {};
    const required = !!req.kinds[i];
    const proposed = SLIDE_KINDS.includes(r.kind) ? (r.kind as SlideKind) : null;
    const kind = req.kinds[i] || proposed || (i === 0 ? 'hero' : i === n - 1 && n > 2 ? 'statement' : VARIETY[(i - 1) % VARIETY.length]);
    return {
      title: fixedTitle || (r.title ? String(r.title).slice(0, 110) : null),
      kind,
      angle: String(r.angle || '').slice(0, 300),
      imageSearchQuery: String(r.imageSearchQuery || '').slice(0, 80),
      required,
    };
  });

  // Make sure every "a ___ slide" request really got a slide (the model sometimes forgets)
  for (const f of req.unplaced) {
    const have = slides.filter((s) => s.kind === f.kind).length;
    const want = req.unplaced.filter((u) => u.kind === f.kind).length + req.kinds.filter((k) => k === f.kind).length;
    if (have >= want) continue;
    const wantsEnd = /\b(end|last|final|closing)\b/i.test(userPrompt.slice(0, 6000)) && f.kind === 'statement';
    const order = wantsEnd
      ? [...slides.keys()].reverse()
      : [...slides.keys()].sort((a, b) => Math.abs(a - n / 2) - Math.abs(b - n / 2)); // middle first
    const slot = order.find((i) => !slides[i].required && (n === 1 || i !== 0 || f.kind === 'hero'));
    if (slot !== undefined) {
      slides[slot] = { ...slides[slot], kind: f.kind, required: true, angle: f.about ? `About ${f.about}. ${slides[slot].angle}` : slides[slot].angle };
    }
  }

  // Morph decks: contents slide second (its cards become the side tabs), statement last
  if (style === 'morph' && n >= 5) {
    if (!slides[1].required) slides[1] = { ...slides[1], kind: 'grid', required: true, title: req.plan[1] || slides[1].title || 'Contents' };
    if (!slides[0].required) slides[0] = { ...slides[0], kind: 'hero' };
    if (!slides[n - 1].required) slides[n - 1] = { ...slides[n - 1], kind: 'statement' };
  }

  // Break up runs of 3+ identical free formats
  for (let i = 2; i < slides.length; i++) {
    const s = slides[i];
    if (!s.required && s.kind === slides[i - 1].kind && s.kind === slides[i - 2].kind) {
      s.kind = VARIETY.find((k) => k !== s.kind && k !== slides[i - 1].kind) || 'story';
    }
  }

  const themeId = pickTheme && data?.themeId && THEME_MAP[String(data.themeId)] ? String(data.themeId) : null;
  const b = data?.brand || {};
  const icon = (BRAND_ICONS as readonly string[]).includes(String(b.icon)) ? String(b.icon) : 'Sparkles';
  const brand = {
    name: String(b.name || req.topic).slice(0, 60),
    domain: b.domain && b.domain !== 'null' ? String(b.domain).slice(0, 80) : null,
    icon,
    isBrand: b.isBrand === true,
  };
  // Rubric: every criterion gets a slide. Use the planner's map, else the best word match, else spread them out.
  const rubricMap: { criterion: string; slide: number }[] = [];
  req.rubricCriteria.forEach((criterion, k) => {
    const fromModel = Array.isArray(data?.rubricMap)
      ? data.rubricMap.filter((m: any) => Number(m?.criterion) === k + 1).map((m: any) => Number(m.slide)).filter((x: number) => x >= 1 && x <= n)
      : [];
    let slideNo = fromModel[0];
    if (!slideNo) {
      const words = criterion.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
      let best = -1, bestScore = 0;
      slides.forEach((sl, i) => {
        const text = `${sl.title || ''} ${sl.angle}`.toLowerCase();
        const score = words.filter((w) => text.includes(w)).length;
        if (score > bestScore) (best = i), (bestScore = score);
      });
      slideNo = best >= 0 ? best + 1 : Math.min(n, 2 + (k % Math.max(1, n - 2)));
    }
    rubricMap.push({ criterion, slide: slideNo });
    const sl = slides[slideNo - 1];
    sl.rubric = [...(sl.rubric || []), criterion];
  });

  return { themeId, brand, slides, rubricMap };
}

// ---------------------------------------------------------------------------
// STEP 3: Write the slides, a few at a time, following the blueprint exactly
// ---------------------------------------------------------------------------
const KIND_RULES: Record<SlideKind, string> = {
  hero: 'subtitle = a sharp one-line promise; content = a 1-2 sentence hook with a surprising fact or question. bulletPoints: []. metrics: up to 2 headline numbers if they make the hook stronger.',
  story: 'content = 2-3 vivid sentences with a concrete example; 2-4 bulletPoints.',
  pillars: 'exactly 3 bulletPoints; each "tag" is a 1-2 word label for that point.',
  metrics: 'exactly 3 metrics with real figures or clearly labelled estimates (numbers, %, $, years); put a plain number in "value" where possible (e.g. "68%", "$1.2B", "4.5x"); "chartTitle" says what is measured; content = one sentence on what the numbers mean.',
  timeline: '3-6 bulletPoints in time/step order; each "tag" is the date, year or step label (e.g. "1998", "Step 1", "Week 2").',
  quote: 'a REAL quote with its real author and role (if unsure, a strong key takeaway with author "Key Takeaway"); content = one sentence on why it matters.',
  comparison: '"columns": exactly 2 objects {"heading": side name, "points": 3-5 short specific points}; the two sides must be compared on the SAME criteria in the same order; content = a one-sentence verdict or key difference.',
  grid: '4-6 bulletPoints; each "tag" is the category (for SWOT use exactly "Strength", "Weakness", "Opportunity", "Threat"; for an agenda use "01", "02"...; for features/team use a short label).',
  statement: 'content = ONE punchy line, max 16 words — the slide shows only this line, huge; subtitle = a short supporting line. bulletPoints: [].',
  graph: `"econGraph": {"type": one of ${ECON_GRAPH_TYPES.map((t) => `"${t.id}"`).join(', ')}, "shift": "increase" or "decrease" (only for demand-shift/supply-shift), "item": what is bought/sold in 1-3 words (e.g. "Big Macs", "coffee", "labour"), "caption": one sentence saying what the graph shows for THIS topic}. Pick the graph that really explains this slide's point. content = 1-2 sentences linking the graph to the topic; 2-3 bulletPoints that walk through the graph (title = what happens, e.g. "Price rises to P₂"; desc = why, with the real-world example).`,
};

const BANNED = [
  "in today's fast-paced world", 'unlock', 'leverage', 'synergy', 'game-changer', 'game changer', 'delve', 'navigate the landscape',
  'ever-evolving', 'cutting-edge', 'seamless', 'robust', 'paradigm', 'revolutionize', 'key point', 'in conclusion', 'tapestry', 'elevate',
];

/** Group mode: split the deck into even, back-to-back parts (the first presenter opens). */
export function presenterFor(index: number, total: number, names: string[]) {
  const m = Math.min(names.length, total);
  const base = Math.floor(total / m), extra = total % m;
  let start = 0;
  for (let p = 0; p < m; p++) {
    const size = base + (p < extra ? 1 : 0);
    if (index < start + size) {
      return { name: names[p], first: index === 0, handoffTo: index === start + size - 1 && p < m - 1 ? names[p + 1] : null };
    }
    start += size;
  }
  return { name: names[m - 1], first: false, handoffTo: null };
}

function chunkPrompt(req: DeckRequirements, bp: Blueprint, userPrompt: string, start: number, end: number, themeName: string, style: DeckStyle): string {
  const outline = bp.slides
    .map((s, i) => `  ${i + 1}. [${s.kind}] ${s.title ? `"${s.title}"` : '(title: you choose)'}${s.angle ? ` — ${s.angle}` : ''}`)
    .join('\n');
  const wanted = bp.slides.slice(start, end).map((s, k) => {
    const n = start + k + 1;
    const titleRule = req.plan[start + k] ? `title MUST be exactly "${req.plan[start + k]}"` : s.title ? `title: "${s.title}" (you may sharpen it)` : 'you choose a punchy, specific title';
    const presenter = req.presenters.length ? presenterFor(start + k, req.slideCount, req.presenters) : null;
    return `- Slide ${n}: format "${s.kind}"; ${titleRule}.\n    Point to make: ${s.angle || 'extend the story logically'}\n    Format rules: ${KIND_RULES[s.kind]}${
      s.rubric?.length ? `\n    MUST clearly satisfy these marking criteria: ${s.rubric.join('; ')}` : ''
    }${presenter ? `\n    Presenter: ${presenter.name}${req.talkMinutes && groupSize > 1 ? ` (speaker notes ≈ ${wordsFor(presenter.name)} words, so every member speaks ~${(req.talkMinutes / groupSize).toFixed(1)} min)` : ''}${presenter.handoffTo ? ` (last slide of their part: end the notes by handing over to ${presenter.handoffTo})` : ''}${presenter.first ? ' (first slide of the talk: they briefly introduce the group)' : ''}` : ''}`;
  });
  // Speaker notes sized to the talk length (people speak about 130 words a minute).
  // In a group, each member gets the same TIME, however many slides they have.
  const notesWords = req.talkMinutes ? Math.max(25, Math.round((req.talkMinutes * 130) / req.slideCount)) : 0;
  const groupSize = Math.min(req.presenters.length, req.slideCount);
  const slidesOf = (name: string) => Array.from({ length: req.slideCount }, (_, i) => presenterFor(i, req.slideCount, req.presenters).name).filter((n) => n === name).length;
  const wordsFor = (name?: string) => (req.talkMinutes && name && groupSize > 1 ? Math.max(25, Math.round((req.talkMinutes / groupSize) * 130 / Math.max(1, slidesOf(name)))) : notesWords);

  return `You are an expert presentation writer creating slides for a ${req.slideCount}-slide deck.

ORIGINAL USER REQUEST (follow every instruction in it): """${userPrompt}"""
TOPIC: ${req.topic}
AUDIENCE: ${req.audience}
TONE: ${req.tone}
VISUAL THEME: ${themeName}
${req.mustInclude.length ? `MUST INCLUDE somewhere in the deck: ${req.mustInclude.join('; ')}\n` : ''}
${req.courseDigest ? `COURSE MATERIAL (the student's own class notes — use its terms, definitions and examples, and follow it where it differs from general knowledge):\n${req.courseDigest}\n\n` : ''}FULL DECK PLAN (format, title, point) — other writers handle the other slides, so do NOT repeat their points:
${outline}

WRITE ONLY THESE ${end - start} SLIDE(S):
${wanted.join('\n')}

${STYLE_RULES[style].write ? `${STYLE_RULES[style].write}

` : ''}WRITING RULES:
1. Return exactly ${end - start} slide(s), in order. Required titles must be copied exactly, character for character.
2. Every slide needs at least one concrete detail: a real name, number, date, place or example. No vague filler.
3. Write like a great speaker, not a brochure: short, active, specific. Bullet titles 2-6 words; bullet "desc" one sentence (max 22 words).
4. Never use these words/phrases: ${BANNED.join(', ')}.
5. Never present invented numbers as exact facts; add "est." to the trend for estimates.
6. Only fill the fields the slide's format needs; leave the others empty ([] or "").
7. "speakerNotes": ${notesWords ? `about ${notesWords} words per slide (the whole talk must last about ${req.talkMinutes} minutes, ~${Math.round((notesWords / 130) * 60)} seconds per slide)` : '2-4 natural sentences'} the presenter can say out loud, adding something NOT already on the slide.${req.presenters.length ? ' Write them in the first person for that slide\'s presenter.' : ''}
8. "imageSearchQuery": 2-5 plain words a stock photo site would understand, naming a CONCRETE thing, person, place or action from THIS slide (not an abstract idea like "strategy" or "success").

Respond ONLY with JSON:
{
  "slides": [
    {
      "title": "...",
      "eyebrow": "short section label, e.g. 02 / THE PROBLEM",
      "subtitle": "...",
      "content": "...",
      "kind": "the format given above",
      "imageSearchQuery": "...",
      "bulletPoints": [{ "tag": "...", "title": "...", "desc": "..." }],
      "metrics": [{ "label": "...", "value": "...", "trend": "...", "change": "..." }],
      "chartTitle": "...",
      "columns": [{ "heading": "...", "points": ["...", "..."] }, { "heading": "...", "points": ["...", "..."] }],
      "quote": { "text": "...", "author": "...", "role": "..." },
      "econGraph": { "type": "...", "shift": "...", "item": "...", "caption": "..." },
      "speakerNotes": "..."
    }
  ]
}`;
}

function fallbackSlide(title: string | null, n: number, topic: string, kind: SlideKind): any {
  return {
    title: title || (n === 1 ? topic : `${topic}`),
    eyebrow: `${String(n).padStart(2, '0')} / ${topic.toUpperCase().slice(0, 24)}`,
    subtitle: '',
    content: 'Add your key message for this slide here.',
    kind,
    imageSearchQuery: `${title || ''} ${topic}`.trim(),
    bulletPoints: [],
    metrics: [],
    speakerNotes: '',
  };
}

export async function writeSlides(ask: AskJson, req: DeckRequirements, bp: Blueprint, userPrompt: string, themeName: string, style: DeckStyle = 'classic'): Promise<any[]> {
  // Up to 8 slides per call: fewer calls = fewer requests against the daily quota
  const CHUNK = 8;
  const ranges: [number, number][] = [];
  for (let i = 0; i < req.plan.length; i += CHUNK) ranges.push([i, Math.min(i + CHUNK, req.plan.length)]);

  const results = await Promise.all(
    ranges.map(async ([start, end]) => {
      const want = end - start;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await ask(
            chunkPrompt(req, bp, userPrompt, start, end, themeName, style),
            (d) => d && Array.isArray(d.slides) && d.slides.length > 0,
            0.85
          );
          const slides = data.slides.slice(0, want);
          if (slides.length === want || attempt === 1) return slides;
        } catch (err: any) {
          console.warn(`[API] Writing slides ${start + 1}-${end} failed (attempt ${attempt + 1}):`, err?.message || err);
        }
      }
      return [];
    })
  );

  // Stitch chunks back together and fill any gaps so the count is ALWAYS exact
  const all: any[] = [];
  ranges.forEach(([start, end], r) => {
    for (let i = start; i < end; i++) {
      all.push(results[r][i - start] || fallbackSlide(req.plan[i], i + 1, req.topic, bp.slides[i].kind));
    }
  });
  if (all.every((s) => s.content === 'Add your key message for this slide here.')) {
    throw new Error('Gemini could not write the slides. Please try again in a moment.');
  }
  return all;
}

// ---------------------------------------------------------------------------
// STEP 4: Turn the model's JSON into clean slides with the right layout
// ---------------------------------------------------------------------------
const KIND_TO_LAYOUT: Record<SlideKind, string> = {
  hero: 'hero-full',
  story: 'hero-split',
  pillars: 'three-pillars',
  metrics: 'chart-metric',
  timeline: 'timeline-milestone',
  quote: 'quote-spotlight',
  comparison: 'comparison',
  grid: 'grid-cards',
  statement: 'big-statement',
  graph: 'econ-graph',
};

const STORY_LAYOUTS = ['hero-split', 'editorial-split', 'showcase-fullscreen'];

function pickLayout(kind: SlideKind, index: number, sequence: string[], storyCount: number): string {
  if (kind !== 'story') return KIND_TO_LAYOUT[kind];
  // Story slides follow the theme family's taste, but rotate so they don't all look the same
  const familyStory = sequence.filter((l) => STORY_LAYOUTS.includes(l));
  const options = familyStory.length ? [...new Set([...familyStory, ...STORY_LAYOUTS])] : STORY_LAYOUTS;
  return options[storyCount % options.length];
}

const BULLET_LIMIT: Record<SlideKind, number> = { hero: 0, story: 4, pillars: 3, metrics: 3, timeline: 6, quote: 0, comparison: 0, grid: 6, statement: 0, graph: 3 };

export function normaliseSlides(raw: any[], req: DeckRequirements, bp: Blueprint, sequence: string[]) {
  let storyCount = 0;
  return raw.map((s, idx) => {
    const fixedTitle = req.plan[idx];
    const kind = bp.slides[idx]?.kind || 'story';
    const layout = pickLayout(kind, idx, sequence, kind === 'story' ? storyCount++ : storyCount);
    const bullets = Array.isArray(s.bulletPoints)
      ? s.bulletPoints
          .map((b: any) => ({
            title: typeof b === 'string' ? b : String(b?.title || ''),
            desc: typeof b === 'string' ? '' : String(b?.desc || ''),
            tag: typeof b === 'string' ? '' : String(b?.tag || ''),
          }))
          .filter((b: any) => b.title)
          .slice(0, BULLET_LIMIT[kind] || 4)
      : [];
    const metrics = Array.isArray(s.metrics)
      ? s.metrics
          .slice(0, kind === 'hero' ? 2 : 3)
          .map((m: any) => ({ label: String(m?.label || ''), value: String(m?.value || ''), trend: String(m?.trend || ''), change: String(m?.change || '') }))
          .filter((m: any) => m.label && m.value)
      : [];
    let columns = Array.isArray(s.columns)
      ? s.columns
          .slice(0, 2)
          .map((c: any) => ({
            heading: String(c?.heading || ''),
            points: Array.isArray(c?.points) ? c.points.map((p: any) => String(p)).filter(Boolean).slice(0, 5) : [],
          }))
          .filter((c: any) => c.heading && c.points.length)
      : [];
    // A comparison without columns: build them from bullets so the slide still compares
    if (kind === 'comparison' && columns.length < 2 && Array.isArray(s.bulletPoints) && s.bulletPoints.length >= 2) {
      const half = Math.ceil(s.bulletPoints.length / 2);
      const pts = s.bulletPoints.map((b: any) => String(b?.title || b));
      columns = [
        { heading: 'Option A', points: pts.slice(0, half) },
        { heading: 'Option B', points: pts.slice(half) },
      ];
    }

    const visualMode = kind === 'metrics' && metrics.length ? 'data-diagram' : 'stock-image';
    return {
      id: `slide-${Date.now()}-${idx + 1}`,
      // Required headings are forced verbatim, no matter what the model wrote
      title: fixedTitle || String(s.title || bp.slides[idx]?.title || `Slide ${idx + 1}`),
      eyebrow: String(s.eyebrow || `${String(idx + 1).padStart(2, '0')} / ${req.topic.toUpperCase().slice(0, 24)}`),
      subtitle: String(s.subtitle || ''),
      content: String(s.content || ''),
      kind,
      visualSubject: String(s.imageSearchQuery || bp.slides[idx]?.imageSearchQuery || s.title || ''),
      imageSearchQuery: String(s.imageSearchQuery || bp.slides[idx]?.imageSearchQuery || `${fixedTitle || s.title || ''} ${req.topic}`),
      visualLayoutType: layout === 'hero-full' ? 'hero-full' : layout === 'chart-metric' ? 'chart-metric' : 'editorial-split',
      bulletPoints: bullets,
      metrics,
      columns,
      chartTitle: String(s.chartTitle || ''),
      quote:
        s.quote && typeof s.quote.text === 'string' && s.quote.text.trim()
          ? { text: s.quote.text, author: String(s.quote.author || 'Key Takeaway'), role: String(s.quote.role || '') }
          : { text: String(s.content || '').slice(0, 160), author: 'Key Takeaway', role: req.topic },
      layout,
      threeArchetype: VALID_ARCHETYPES[idx % VALID_ARCHETYPES.length],
      threeSettings: {
        material: VALID_MATERIALS[idx % VALID_MATERIALS.length],
        cameraAngle: 'cinematic',
        animationSpeed: 0.8,
        wireframe: false,
        exploded: 0,
      },
      speakerNotes: String(s.speakerNotes || ''),
      ...(req.presenters.length ? { presenter: presenterFor(idx, raw.length, req.presenters).name } : {}),
      transition: VALID_TRANSITIONS[idx % VALID_TRANSITIONS.length],
      visualMode,
      ...(kind === 'graph' ? { econGraph: normaliseEconGraph(s.econGraph) || guessEconGraph(`${s.title || ''} ${s.content || ''} ${bp.slides[idx]?.angle || ''}`, req.topic) } : {}),
    };
  });
}

export function buildChecks(req: DeckRequirements, slides: any[], bp?: Blueprint) {
  const checks: { label: string; passed: boolean }[] = [];
  checks.push({
    label: `${req.slideCount} slides${req.slideCountSource === 'prompt' ? ' (as requested)' : req.slideCountSource === 'selector' ? ' (from slide count setting)' : ''}`,
    passed: slides.length === req.slideCount,
  });
  if (req.headings.length) {
    const used = req.headings.filter((h) => slides.some((s) => sameHeading(s.title, h))).length;
    checks.push({ label: `${used}/${req.headings.length} of your headings used word-for-word, in order`, passed: used === req.headings.length });
  }
  // Each slide format the user asked for
  const taken = new Set<number>();
  for (const f of req.formatRequests) {
    let at = -1;
    if (f.slide && slides[f.slide - 1]?.kind === f.kind) at = f.slide - 1;
    else at = slides.findIndex((s, i) => s.kind === f.kind && !taken.has(i));
    if (at >= 0) taken.add(at);
    checks.push({
      label: at >= 0 ? `"${f.phrase}" slide → slide ${at + 1}` : `"${f.phrase}" slide`,
      passed: at >= 0,
    });
  }
  const deckText = JSON.stringify(slides).toLowerCase();
  for (const item of req.mustInclude) {
    const words = item.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const hit = words.length === 0 || words.filter((w) => deckText.includes(w)).length >= Math.ceil(words.length / 2);
    checks.push({ label: `Includes: ${item}`, passed: hit });
  }
  // Rubric mode: each marking criterion and the slide that covers it
  for (const r of bp?.rubricMap || []) {
    checks.push({ label: `Rubric: ${r.criterion} → slide ${r.slide}`, passed: r.slide >= 1 && r.slide <= slides.length });
  }
  // Time-based: speaker notes sized to the talk
  if (req.talkMinutes) {
    const words = slides.reduce((n, s) => n + String(s.speakerNotes || '').split(/\s+/).filter(Boolean).length, 0);
    const minutes = words / 130;
    checks.push({ label: `~${Number.isInteger(req.talkMinutes) ? req.talkMinutes : req.talkMinutes.toFixed(1)}-min talk: speaker notes ≈ ${minutes.toFixed(1)} min spoken`, passed: minutes >= req.talkMinutes * 0.6 && minutes <= req.talkMinutes * 1.5 });
  }
  // Course material
  if (req.courseFiles) {
    checks.push({ label: `Built from your course material (${req.courseFiles} file${req.courseFiles > 1 ? 's' : ''}) — not saved`, passed: !!req.courseDigest });
  }
  // Group mode
  if (req.presenters.length) {
    const used = [...new Set(slides.map((s) => s.presenter).filter(Boolean))];
    checks.push({ label: `Split between ${used.join(', ')}`, passed: used.length === Math.min(req.presenters.length, slides.length) });
  }
  // "Words per slide" (most rubrics mark down text-heavy slides)
  const onScreen = (s: any) =>
    [s.title, s.subtitle, s.content, ...(s.bulletPoints || []).flatMap((b: any) => [b.title, b.desc]), ...(s.metrics || []).flatMap((m: any) => [m.label, m.value]), ...(s.columns || []).flatMap((c: any) => [c.heading, ...(c.points || [])])]
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length;
  const wordy = slides.map((s, i) => ({ n: i + 1, w: onScreen(s) })).filter((x) => x.w > 60);
  checks.push({ label: wordy.length ? `Text-heavy: slide ${wordy.map((x) => `${x.n} (${x.w} words)`).join(', ')} — trim before presenting` : 'Every slide is ≤ 60 words, so you explain instead of reading', passed: !wordy.length });
  const formatsUsed = new Set(slides.map((s) => s.kind)).size;
  checks.push({ label: `${formatsUsed} different slide formats used`, passed: slides.length < 4 || formatsUsed >= Math.min(4, slides.length - 1) });
  const withPhotos = slides.filter((s) => s.imageUrl && s.imageSource !== 'Library').length;
  const needPhotos = slides.filter((s) => !['statement', 'comparison', 'grid'].includes(s.kind)).length;
  checks.push({ label: `${withPhotos}/${slides.length} slides got a topic-matched online photo`, passed: withPhotos >= Math.ceil(needPhotos / 2) });
  return checks;
}
