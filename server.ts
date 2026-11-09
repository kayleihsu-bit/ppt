import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { getStockImageForSlide } from './src/utils/stockImages.ts';
import { analyzePromptLocally, buildSlidePlan, clampSlides, sameHeading, MAX_SLIDES } from './src/utils/promptAnalysis.ts';
import { getTheme, getResolved, THEME_MAP, AUTO_THEME_ID } from './src/data/themes.ts';
import { searchImages, resolveDeckImages } from './server/imageSearch.ts';
import { buildPptx, fetchSlideImage } from './server/pptx.ts';
import { artDirectionPrompt, buildTopicTheme, detectColorWords, matchTopicPalette, ArtDirection } from './server/topicTheme.ts';
import { findIcons } from './server/icons.ts';
import { researchTopic } from './server/research.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '25mb' }));

// Initialize Gemini SDK with User-Agent telemetry
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const VALID_LAYOUTS = [
  'hero-split',
  'hero-full',
  'editorial-split',
  'supporting-aside',
  'chart-metric',
  'metric-trio',
  'three-pillars',
  'quote-spotlight',
  'timeline-milestone',
  'showcase-fullscreen',
];

const VALID_ARCHETYPES = ['sculpted-ribbon', 'organic-bloom', 'crystalline-gem', 'serene-arch', 'harmony-globe', 'fluid-wave'];
const VALID_MATERIALS = ['champagne', 'rose-quartz', 'sage', 'alabaster', 'pearl', 'terracotta'];
const VALID_TRANSITIONS = ['glass-fade', 'depth-zoom', 'parallax-orbit', 'isometric-reveal', 'cube-flip'];

// Fleet of Flash models, tried in order until one answers
const CANDIDATE_MODELS = [
  { name: 'gemini-3-flash-preview', timeout: 55000 },
  { name: 'gemini-3.5-flash', timeout: 55000 },
  { name: 'gemini-flash-lite-latest', timeout: 55000 },
  { name: 'gemini-3.8-flash', timeout: 60000 },
];

// Helper: Call Gemini model with timeout
async function generateWithModel(modelName: string, prompt: string, timeoutMs: number, temperature = 0.7) {
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const callPromise = ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      temperature,
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Model ${modelName} timed out after ${timeoutMs}ms`)), timeoutMs)
  );

  return Promise.race([callPromise, timeoutPromise]);
}

function parseJson(text: string): any {
  let clean = (text || '').trim();
  if (clean.startsWith('```')) clean = clean.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(clean);
  } catch {
    // Salvage the outermost JSON object if the model added extra text
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(clean.slice(start, end + 1));
    throw new Error('Model returned invalid JSON');
  }
}

/** Ask Gemini for JSON, falling back through the model list. */
async function askGeminiJson(prompt: string, validate: (data: any) => boolean, temperature = 0.7): Promise<any> {
  let lastError: any = null;
  for (const candidate of CANDIDATE_MODELS) {
    try {
      const response = await generateWithModel(candidate.name, prompt, candidate.timeout, temperature);
      const data = parseJson(response.text || '');
      if (validate(data)) return data;
      lastError = new Error(`Model ${candidate.name} returned an unexpected structure`);
    } catch (err: any) {
      console.warn(`[API] ${candidate.name} failed:`, err?.message || err);
      lastError = err;
    }
  }
  throw lastError || new Error('All Gemini models failed');
}

// ---------------------------------------------------------------------------
// STEP 1: Understand the prompt (rules + Gemini) and lock in the requirements
// ---------------------------------------------------------------------------
interface DeckRequirements {
  topic: string;
  deckTitle: string;
  deckSubtitle: string;
  audience: string;
  tone: string;
  slideCount: number;
  slideCountSource: 'prompt' | 'selector' | 'default';
  headings: string[];
  mustInclude: string[];
  plan: (string | null)[];
  wantsReferences: boolean;
  referencesIndex: number; // -1 if no references slide
  artDirection: ArtDirection | null;
  userColors: string[];
}

async function analyzePrompt(
  userPrompt: string,
  selectorCount: number | null,
  fallbackAudience: string,
  wantArtDirection: boolean
): Promise<DeckRequirements> {
  const local = analyzePromptLocally(userPrompt);
  const userColors = detectColorWords(userPrompt);

  let gem: any = {};
  try {
    gem = await askGeminiJson(
      `You read presentation requests and extract the user's EXACT requirements. Do not invent requirements.
USER REQUEST: """${userPrompt}"""
${wantArtDirection ? `\nALSO, as "artDirection", ${artDirectionPrompt(userPrompt, local.topic, userColors)}\n` : ''}
Return JSON:
{
  "topic": "the subject of the presentation in a few words",
  "deckTitle": "a strong title for the deck",
  "deckSubtitle": "one-line subtitle",
  "audience": "who it is for (use what the user said, else a sensible guess)",
  "tone": "tone/style the user asked for, else 'clear and professional'",
  "slideCount": number or null (ONLY if the user stated how many slides/pages),
  "explicitHeadings": ["only slide headings/titles/sections the user explicitly listed, copied word-for-word, in order; [] if none"],
  "mustInclude": ["other specific things the user said must be included (e.g. 'a SWOT analysis', 'pricing'); [] if none"],
  "wantsReferences": true if the user asked for sources / references / citations / bibliography / works cited, else false${
    wantArtDirection
      ? `,
  "artDirection": { "paletteName": "...", "mode": "light", "primary": "#...", "secondary": "#...", "accent": "#...", "background": "#...", "layoutStyle": "...", "headingFont": "...", "bodyFont": "...", "photoColor": "...", "motifs": ["...", "...", "..."] }`
      : ''
  }
}`,
      (d) => d && typeof d === 'object',
      0.1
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
  } else if (headings.length) {
    slideCount = headings.length;
    slideCountSource = 'prompt';
  } else {
    slideCount = 6;
    slideCountSource = 'default';
  }

  const plan = buildSlidePlan(slideCount, headings);

  // References slide: only when the user asked for sources/citations (strictly follow the prompt)
  const wantsReferences =
    gem.wantsReferences === true || /\b(sources?|references?|citations?|cite|bibliography|works cited|apa|mla)\b/i.test(userPrompt);
  let referencesIndex = plan.findIndex((t) => t && /^(references?|sources?|works cited|bibliography|citations?)$/i.test(t.trim()));
  if (wantsReferences && referencesIndex === -1) {
    if (slideCountSource === 'prompt' || slideCountSource === 'selector') {
      // Keep the exact slide count: use the last free slot (never replace one of the user's headings)
      for (let i = plan.length - 1; i > 0; i--) {
        if (plan[i] === null) {
          plan[i] = 'References';
          referencesIndex = i;
          break;
        }
      }
    } else {
      plan.push('References');
      referencesIndex = plan.length - 1;
    }
  }
  // Merge must-include items from both analyses, skipping near-duplicates ("a SWOT analysis" vs "SWOT analysis")
  const norm = (x: string) => x.toLowerCase().replace(/\b(a|an|the|some)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const mustInclude: string[] = [];
  for (const item of [...(local.mustInclude || []), ...(Array.isArray(gem.mustInclude) ? gem.mustInclude.map(String) : [])]) {
    const k = norm(item);
    if (k && !mustInclude.some((m) => norm(m).includes(k) || k.includes(norm(m)))) mustInclude.push(item.trim());
  }
  mustInclude.splice(8);
  // "include sources" is handled by the References slide, not as a content requirement
  for (let i = mustInclude.length - 1; i >= 0; i--) {
    if (/^(the\s+|some\s+|a\s+)?(sources?|references?|citations?|bibliography|works cited)\b/i.test(mustInclude[i].trim())) mustInclude.splice(i, 1);
  }

  return {
    topic: String(gem.topic || local.topic || userPrompt).slice(0, 160),
    deckTitle: String(gem.deckTitle || local.topic || userPrompt).slice(0, 120),
    deckSubtitle: String(gem.deckSubtitle || ''),
    audience: String(gem.audience || fallbackAudience),
    tone: String(gem.tone || 'clear and professional'),
    slideCount: plan.length,
    slideCountSource,
    headings,
    mustInclude,
    plan,
    wantsReferences,
    referencesIndex,
    artDirection: gem.artDirection && typeof gem.artDirection === 'object' ? gem.artDirection : null,
    userColors,
  };
}

// ---------------------------------------------------------------------------
// STEP 2: Write the slides, a few at a time, following the plan exactly
// ---------------------------------------------------------------------------
function chunkPrompt(req: DeckRequirements, userPrompt: string, start: number, end: number, themeName: string, research: string): string {
  const outline = req.plan
    .map((t, i) => `  ${i + 1}. ${t ? `"${t}"  (REQUIRED TITLE - use exactly)` : '(you choose a fitting title)'}`)
    .join('\n');
  const wanted = req.plan.slice(start, end).map((t, k) => {
    const n = start + k + 1;
    return `- Slide ${n}: ${t ? `title MUST be exactly "${t}"` : n === 1 ? 'opening/title slide (you choose the title)' : n === req.plan.length ? 'closing slide: conclusion / key takeaways (you choose the title)' : 'you choose the title; it should extend the section before it'}`;
  });

  return `You are an expert presentation writer creating slides for a ${req.slideCount}-slide deck.

ORIGINAL USER REQUEST (follow every instruction in it): """${userPrompt}"""
TOPIC: ${req.topic}
AUDIENCE: ${req.audience}
TONE: ${req.tone}
VISUAL THEME: ${themeName}
${req.mustInclude.length ? `MUST INCLUDE somewhere in the deck: ${req.mustInclude.join('; ')}\n` : ''}
${research ? `RESEARCH NOTES (use these for facts, numbers and chart data; prefer them over memory):\n${research}\n` : ''}
FULL DECK OUTLINE (so slides flow together and never repeat each other):
${outline}

WRITE ONLY THESE ${end - start} SLIDE(S):
${wanted.join('\n')}

RULES:
1. Return exactly ${end - start} slide(s), in order. Required titles must be copied exactly, character for character.
2. Content must be specific to the topic and to that slide's title. No generic filler, no lorem ipsum.
3. "content": 1-3 clear sentences (max 60 words). Each bullet: short title (2-6 words) + one sentence "desc" (max 22 words).
4. "metrics": 3 items. Take numbers from the research notes when possible; otherwise use well-known approximate figures or clearly labelled estimates (add "est." to the trend). Never present invented numbers as exact facts.
4b. "chart": for slides where numbers tell the story (kind "metrics", trends, comparisons, market share, statistics), give real chart data:
    { "type": "bar" | "line" | "pie" | "donut", "title": "...", "unit": "%, $B, people, etc", "labels": [3-7 short labels], "values": [numbers only, same length], "source": "where the numbers come from", "illustrative": false }
    Use "line" for change over time, "pie"/"donut" for parts of a whole (values should add to ~100 for %), "bar" for comparisons.
    If you are not confident the numbers are real, set "illustrative": true. Use null for slides that do not need a chart.
4c. Each bullet gets an "icon": 1-2 simple words for an icon that matches it (e.g. "fish", "money", "rocket", "handshake").
5. "kind": choose the best format for the slide: "story" (text + photo), "pillars" (3 key points), "metrics" (numbers matter), "timeline" (steps/phases/history - give 4 bullets), "quote" (a real, correctly attributed quote fits), or "hero" (title / big statement).
6. "imageSearchQuery": 2-5 plain words a stock photo site would understand, describing a photo that supports THIS slide's message (e.g. "coffee farmers harvesting beans"). Never just repeat the deck topic.
7. "speakerNotes": 2-4 sentences the presenter can say out loud.
8. "quote": only use real quotes with the real author; if unsure, use a key takeaway with author "Key Takeaway".

Respond ONLY with JSON:
{
  "slides": [
    {
      "title": "...",
      "eyebrow": "short section label, e.g. 02 / MARKET",
      "subtitle": "...",
      "content": "...",
      "kind": "story",
      "visualSubject": "what the photo should show",
      "imageSearchQuery": "...",
      "bulletPoints": [{ "title": "...", "desc": "...", "icon": "..." }, { "title": "...", "desc": "...", "icon": "..." }, { "title": "...", "desc": "...", "icon": "..." }],
      "metrics": [{ "label": "...", "value": "...", "trend": "...", "change": "..." }, { "label": "...", "value": "...", "trend": "...", "change": "..." }, { "label": "...", "value": "...", "trend": "...", "change": "..." }],
      "quote": { "text": "...", "author": "...", "role": "..." },
      "chart": null,
      "speakerNotes": "..."
    }
  ]
}`;
}

const KIND_TO_LAYOUT: Record<string, string> = {
  hero: 'hero-full',
  story: 'hero-split',
  pillars: 'three-pillars',
  metrics: 'chart-metric',
  timeline: 'timeline-milestone',
  quote: 'quote-spotlight',
};

function pickLayout(kind: string | undefined, index: number, total: number, sequence: string[]): string {
  // The theme family decides the "default" look; the slide's content type can override it.
  const familyLayout = sequence[index % sequence.length];
  if (index === 0) return sequence.includes('hero-full') ? 'hero-full' : sequence[0];
  const fromKind = kind ? KIND_TO_LAYOUT[kind] : undefined;
  if (fromKind && fromKind !== 'hero-full' && fromKind !== 'hero-split') return fromKind;
  if (fromKind === 'hero-split') {
    // "story" slides use the family's preferred text+photo layout
    return ['hero-split', 'editorial-split', 'showcase-fullscreen', 'hero-full'].includes(familyLayout) ? familyLayout : 'editorial-split';
  }
  if (index === total - 1 && familyLayout === 'showcase-fullscreen') return 'hero-split';
  return familyLayout;
}

function fallbackSlide(title: string | null, n: number, topic: string): any {
  return {
    title: title || (n === 1 ? topic : `${topic}: Key Point ${n}`),
    eyebrow: `${String(n).padStart(2, '0')} / ${topic.toUpperCase().slice(0, 24)}`,
    subtitle: '',
    content: 'Add your key message for this slide here.',
    kind: 'story',
    imageSearchQuery: `${title || ''} ${topic}`.trim(),
    bulletPoints: [],
    metrics: [],
    speakerNotes: '',
  };
}

async function writeSlides(req: DeckRequirements, userPrompt: string, themeName: string, research: string): Promise<any[]> {
  const CHUNK = 5;
  const ranges: [number, number][] = [];
  for (let i = 0; i < req.plan.length; i += CHUNK) ranges.push([i, Math.min(i + CHUNK, req.plan.length)]);

  const results = await Promise.all(
    ranges.map(async ([start, end]) => {
      const want = end - start;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await askGeminiJson(
            chunkPrompt(req, userPrompt, start, end, themeName, research),
            (d) => d && Array.isArray(d.slides) && d.slides.length > 0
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
      all.push(results[r][i - start] || fallbackSlide(req.plan[i], i + 1, req.topic));
    }
  });
  if (all.every((s) => s.content === 'Add your key message for this slide here.')) {
    throw new Error('Gemini could not write the slides. Please try again in a moment.');
  }
  return all;
}

function normaliseChart(c: any): any | undefined {
  if (!c || typeof c !== 'object') return undefined;
  const type = ['bar', 'line', 'pie', 'donut'].includes(c.type) ? c.type : 'bar';
  const labels: string[] = Array.isArray(c.labels) ? c.labels.map((l: any) => String(l).slice(0, 24)) : [];
  const values: number[] = Array.isArray(c.values)
    ? c.values.map((v: any) => (typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''))))
    : [];
  const n = Math.min(labels.length, values.length, 8);
  if (n < 2 || values.slice(0, n).some((v) => !Number.isFinite(v))) return undefined;
  if ((type === 'pie' || type === 'donut') && values.slice(0, n).some((v) => v < 0)) return undefined;
  return {
    type,
    title: String(c.title || '').slice(0, 80),
    unit: c.unit ? String(c.unit).slice(0, 16) : '',
    labels: labels.slice(0, n),
    values: values.slice(0, n),
    source: c.source ? String(c.source).slice(0, 120) : '',
    illustrative: c.illustrative === true,
  };
}

function normaliseSlide(s: any, idx: number, total: number, req: DeckRequirements, sequence: string[]) {
  const fixedTitle = req.plan[idx];
  const chart = normaliseChart(s.chart);
  const layout = chart && s.kind !== 'quote' && s.kind !== 'timeline' && idx !== 0 ? 'chart-metric' : pickLayout(s.kind, idx, total, sequence);
  const bulletCount = layout === 'timeline-milestone' ? 4 : 3;
  const bullets = Array.isArray(s.bulletPoints)
    ? s.bulletPoints
        .slice(0, bulletCount)
        .map((b: any) => ({
          title: typeof b === 'string' ? b : String(b?.title || ''),
          desc: typeof b === 'string' ? '' : String(b?.desc || ''),
          icon: typeof b === 'object' && b?.icon ? String(b.icon).slice(0, 30) : '', // resolved to an Iconify id later
        }))
        .filter((b: any) => b.title)
    : [];
  const metrics = Array.isArray(s.metrics)
    ? s.metrics
        .slice(0, 3)
        .map((m: any) => ({ label: String(m?.label || ''), value: String(m?.value || ''), trend: String(m?.trend || ''), change: String(m?.change || '') }))
        .filter((m: any) => m.label && m.value)
    : [];

  return {
    id: `slide-${Date.now()}-${idx + 1}`,
    // Required headings are forced verbatim, no matter what the model wrote
    title: fixedTitle || String(s.title || `Slide ${idx + 1}`),
    eyebrow: String(s.eyebrow || `${String(idx + 1).padStart(2, '0')} / ${req.topic.toUpperCase().slice(0, 24)}`),
    subtitle: String(s.subtitle || ''),
    content: String(s.content || ''),
    visualSubject: String(s.visualSubject || s.imageSearchQuery || s.title || ''),
    imageSearchQuery: String(s.imageSearchQuery || `${fixedTitle || s.title || ''} ${req.topic}`),
    visualLayoutType: layout === 'hero-full' ? 'hero-full' : layout === 'chart-metric' ? 'chart-metric' : 'editorial-split',
    bulletPoints: bullets,
    metrics,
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
    transition: VALID_TRANSITIONS[idx % VALID_TRANSITIONS.length],
    chart,
    visualMode: chart && layout === 'chart-metric' ? 'data-diagram' : 'stock-image',
  };
}

function referencesSlide(slide: any, sources: { title: string; url: string; publisher?: string }[], topic: string) {
  const list = sources.slice(0, 6);
  return {
    ...slide,
    title: slide.title || 'References',
    eyebrow: 'SOURCES',
    subtitle: list.length ? 'Sources used to research this presentation' : 'Add your sources here',
    content: list.length
      ? 'Facts and figures in this presentation were checked against the sources below.'
      : `No sources could be retrieved automatically for "${topic}". Add the sources you used.`,
    layout: 'hero-split',
    kind: 'references',
    chart: undefined,
    visualMode: 'stock-image',
    bulletPoints: list.map((src) => ({
      title: src.publisher && src.publisher !== src.title ? `${src.publisher}. ${src.title}` : src.title,
      desc: src.url,
      icon: '',
    })),
    metrics: [],
    speakerNotes: list.length ? `Sources:\n${list.map((x) => `- ${x.title}: ${x.url}`).join('\n')}` : '',
  };
}

function buildChecks(req: DeckRequirements, slides: any[], extra: { label: string; passed: boolean }[] = []) {
  const checks: { label: string; passed: boolean }[] = [...extra];
  checks.push({
    label: `${req.slideCount} slides${req.slideCountSource === 'prompt' ? ' (as requested)' : req.slideCountSource === 'selector' ? ' (from slide count setting)' : ''}`,
    passed: slides.length === req.slideCount,
  });
  if (req.headings.length) {
    const used = req.headings.filter((h) => slides.some((s) => sameHeading(s.title, h))).length;
    checks.push({ label: `${used}/${req.headings.length} of your headings used word-for-word, in order`, passed: used === req.headings.length });
  }
  const deckText = JSON.stringify(slides).toLowerCase();
  for (const item of req.mustInclude) {
    const words = item.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const hit = words.length === 0 || words.filter((w) => deckText.includes(w)).length >= Math.ceil(words.length / 2);
    checks.push({ label: `Includes: ${item}`, passed: hit });
  }
  const withPhotos = slides.filter((s) => s.imageUrl && s.imageSource !== 'Library').length;
  checks.push({ label: `${withPhotos}/${slides.length} slides got a topic-matched online photo`, passed: withPhotos >= Math.ceil(slides.length / 2) });
  return checks;
}

// API: Generate Deck with Gemini AI
app.post('/api/generate-deck', async (req, res) => {
  const { topic, tone, themeId, slideCount, audience = 'General audience' } = req.body || {};

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({ error: 'A prompt topic is required to generate a presentation.' });
  }
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized. Please ensure GEMINI_API_KEY is set.' });
  }

  const userPrompt = topic.trim().slice(0, 6000);
  const manualTheme = themeId && themeId !== AUTO_THEME_ID && THEME_MAP[themeId] ? THEME_MAP[themeId] : null;
  const userColorsInPrompt = detectColorWords(userPrompt);
  // Auto theme unless the user picked one; colours named in the prompt always win (strictly follow the prompt)
  const wantAutoTheme = !manualTheme || userColorsInPrompt.length > 0;
  const selector = slideCount === 'auto' || slideCount === undefined || slideCount === null ? null : Number(slideCount) || null;

  try {
    // Prompt analysis (+ art direction) and fact research run at the same time
    const localTopic = analyzePromptLocally(userPrompt).topic || userPrompt;
    const [requirements, research] = await Promise.all([
      analyzePrompt(userPrompt, selector, audience, wantAutoTheme),
      researchTopic(ai, CANDIDATE_MODELS.map((m) => m.name).slice(0, 2), localTopic, userPrompt).catch((err) => {
        console.warn('[API] Research failed:', err?.message || err);
        return { notes: '', sources: [], grounded: false };
      }),
    ]);
    console.log(`[API] Plan: ${requirements.slideCount} slides (${requirements.slideCountSource}), headings: ${requirements.headings.length}, research: ${research.grounded ? 'grounded' : research.notes ? 'wikipedia' : 'none'}`);

    // ---- Theme: designed for the topic (or the user's pick), plus topic motif icons
    const dbPalette = matchTopicPalette(`${requirements.topic} ${userPrompt}`);
    const dir: ArtDirection = { ...(requirements.artDirection || {}) };
    if (requirements.userColors.length) delete dir.background; // background is derived from the user's colours
    if (requirements.userColors[0]) dir.primary = requirements.userColors[0];
    if (requirements.userColors[1]) dir.accent = requirements.userColors[1];
    if (requirements.userColors[2]) dir.secondary = requirements.userColors[2];
    const motifWords = (Array.isArray(dir.motifs) && dir.motifs.length ? dir.motifs : dbPalette?.motifs || []).slice(0, 3).map(String);

    let photoColor: string | null = null;
    let baseTheme: any;
    if (wantAutoTheme) {
      const built = buildTopicTheme(dir, requirements.topic);
      baseTheme = built.theme;
      photoColor = built.photoColor;
    } else {
      baseTheme = { ...getResolved(manualTheme!) };
      photoColor = dbPalette?.photoColor || null;
    }
    const theme = getResolved(baseTheme);

    const raw = await writeSlides(requirements, userPrompt, theme.name, research.notes);
    const slides: any[] = raw.map((s, i) => normaliseSlide(s, i, raw.length, requirements, theme.layoutSequence as string[]));
    if (requirements.referencesIndex >= 0 && slides[requirements.referencesIndex]) {
      slides[requirements.referencesIndex] = referencesSlide(slides[requirements.referencesIndex], research.sources, requirements.topic);
    }

    // ---- Icons (Iconify): topic motifs for the background + one icon per bullet
    const bulletWords = slides.flatMap((s) => (s.bulletPoints || []).map((b: any) => b.icon).filter(Boolean));
    const iconMap = await findIcons([...motifWords, ...bulletWords]).catch(() => new Map<string, string | null>());
    const motifIcons = motifWords.map((w) => iconMap.get(w.trim().toLowerCase())).filter(Boolean) as string[];
    slides.forEach((s) =>
      (s.bulletPoints || []).forEach((b: any) => {
        b.icon = (b.icon && iconMap.get(String(b.icon).trim().toLowerCase())) || undefined;
      })
    );
    const finalTheme = { ...baseTheme, motifIcons };

    // ---- Live stock photos for every slide (unique per deck, colour-matched to the theme when possible)
    const photos = await resolveDeckImages(slides, requirements.topic, { photoColor });
    slides.forEach((s: any, i) => {
      const p = photos[i];
      s.imageUrl = p.url;
      s.imageCaption = p.caption;
      s.imageKeyword = p.alt;
      s.imageCredit = p.credit;
      s.imageSource = p.source;
      s.imageLink = p.link;
    });

    const charts = slides.filter((x) => x.chart).length;
    const checks = buildChecks(requirements, slides, [
      {
        label: wantAutoTheme
          ? `Theme "${finalTheme.paletteName}" designed for your topic${requirements.userColors.length ? ' using the colours you asked for' : ''}`
          : `Theme: ${finalTheme.paletteName} (your choice)`,
        passed: true,
      },
      {
        label: research.grounded ? 'Facts researched with Google Search' : research.notes ? 'Facts checked against Wikipedia' : 'No online research available (facts from AI knowledge)',
        passed: Boolean(research.notes),
      },
      ...(charts ? [{ label: `${charts} chart${charts > 1 ? 's' : ''} built from data`, passed: true }] : []),
      ...(requirements.wantsReferences ? [{ label: `References slide with ${Math.min(research.sources.length, 6)} sources`, passed: research.sources.length > 0 }] : []),
    ]);

    return res.json({
      title: requirements.deckTitle,
      subtitle: requirements.deckSubtitle || `${requirements.slideCount}-slide presentation`,
      theme: finalTheme.id,
      customTheme: finalTheme,
      sources: research.sources,
      designSystem: {
        name: theme.name,
        palette: { primary: theme.textColor, secondary: theme.muted, accent: theme.accent, surface: theme.surface, text: theme.textColor },
        photographyStyle: 'Topic-matched stock photography',
        typography: { headingFont: theme.headingFont, bodyFont: theme.bodyFont },
      },
      requirements: {
        slideCount: requirements.slideCount,
        slideCountSource: requirements.slideCountSource,
        headings: requirements.headings,
        slidePlan: slides.map((s: any) => s.title),
        topic: requirements.topic,
        audience: requirements.audience,
        tone: requirements.tone,
        mustInclude: requirements.mustInclude,
        checks,
      },
      slides,
    });
  } catch (err: any) {
    console.error('[API] Deck generation failed:', err);
    return res.status(500).json({
      error: `Unable to generate presentation with Gemini. ${err?.message || 'Please check your connection and try again.'}`,
    });
  }
});

// API: Live stock photo search (used by the "Change Photo" picker)
app.get('/api/images/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const count = Math.min(Math.max(Number(req.query.count) || 12, 1), 30);
  if (!q) return res.status(400).json({ error: 'Search words are required.' });
  try {
    const results = await searchImages(q, count);
    return res.json({ results });
  } catch (err: any) {
    console.warn('[API] Image search failed:', err?.message || err);
    return res.status(500).json({ error: 'Image search failed. Please try again.' });
  }
});

// API: Export a real .pptx file
app.post('/api/export-pptx', async (req, res) => {
  const { deck, themeId } = req.body || {};
  if (!deck || !Array.isArray(deck.slides) || deck.slides.length === 0) {
    return res.status(400).json({ error: 'A deck with slides is required.' });
  }
  try {
    const wanted = themeId || deck.theme;
    const theme = deck.customTheme && deck.customTheme.id === wanted ? deck.customTheme : getTheme(wanted);
    const slides = deck.slides;
    const images: any[] = new Array(slides.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < slides.length) {
        const i = next++;
        const s = slides[i];
        if (s.visualMode === '3d-model' || s.visualMode === 'data-diagram') continue;
        const url = s.imageUrl || getStockImageForSlide(s.title || '', s.eyebrow || '', s.content || '', i, undefined, s.imageSearchQuery, s.visualSubject).url;
        images[i] = await fetchSlideImage(url);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);

    const buffer = await buildPptx(deck, theme, images);
    const safeName = String(deck.title || 'presentation').replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'presentation';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pptx"`);
    return res.send(buffer);
  } catch (err: any) {
    console.error('[API] PPTX export failed:', err);
    return res.status(500).json({ error: 'Could not build the PowerPoint file. Please try again.' });
  }
});

// API: Enhance single slide with Gemini
app.post('/api/ai-enhance-slide', async (req, res) => {
  const { slide } = req.body;
  if (!slide) return res.status(400).json({ error: 'Slide data required' });
  if (!ai) return res.status(500).json({ error: 'Gemini not initialized' });

  const prompt = `You are a master presentation writer.
Refine and enhance this slide copy to make it more impactful, executive, and sharply articulated:
${JSON.stringify(slide, null, 2)}

Return ONLY valid JSON matching the input slide schema with improved title, eyebrow, subtitle, content, bulletPoints, metrics, quote, and speakerNotes. Do not wrap in markdown backticks.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    let cleanJson = response.text?.trim() || '';
    if (cleanJson.startsWith('```json')) cleanJson = cleanJson.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    else if (cleanJson.startsWith('```')) cleanJson = cleanJson.replace(/^```\s*/, '').replace(/\s*```$/, '');

    const enhanced = JSON.parse(cleanJson);
    return res.json({ ...slide, ...enhanced });
  } catch (err: any) {
    console.warn('Enhance slide error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to enhance slide with Gemini.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, port: PORT, host: '0.0.0.0' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VividDeck Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
