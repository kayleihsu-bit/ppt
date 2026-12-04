import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { getStockImageForSlide } from './src/utils/stockImages.ts';
import { analyzePrompt, planDeck, writeSlides, normaliseSlides, buildChecks, digestCourseMaterial, type CourseFile } from './server/deckPipeline.ts';
import { getTheme, getResolved, THEME_MAP } from './src/data/themes.ts';
import { searchImages, resolveDeckImages, findLogo } from './server/imageSearch.ts';
import { buildPptx, fetchSlideImage } from './server/pptx.ts';
import { makeSourcesSlide, cleanFileTitle } from './src/utils/sources.ts';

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

// Fleet of Flash models, tried in order until one answers
const CANDIDATE_MODELS = [
  { name: 'gemini-3-flash-preview', timeout: 55000 },
  { name: 'gemini-3.5-flash', timeout: 55000 },
  { name: 'gemini-flash-lite-latest', timeout: 55000 },
  { name: 'gemini-3.8-flash', timeout: 60000 },
];

// Helper: Call Gemini model with timeout
async function generateWithModel(modelName: string, prompt: string | any[], timeoutMs: number, temperature = 0.7) {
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

// Models that hit their quota are skipped until the quota resets (free tier: ~20 requests/day/model)
const exhaustedUntil = new Map<string, number>();

function quotaRetryMs(err: any): number | null {
  const msg = String(err?.message || err || '');
  if (!/RESOURCE_EXHAUSTED|"code":\s*429|quota/i.test(msg)) return null;
  const m = msg.match(/retry in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
  if (m && m.length >= 4) return ((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 1000;
  if (m) return +m[1] * 1000;
  return 60 * 60 * 1000;
}

/**
 * Ask Gemini for JSON, falling back through the model list.
 * `prefer` puts one model first (e.g. the lite model for quick jobs, saving the main model's quota).
 */
async function askGeminiJson(prompt: string | any[], validate: (data: any) => boolean, temperature = 0.7, prefer?: string): Promise<any> {
  let lastError: any = null;
  const order = prefer ? [...CANDIDATE_MODELS].sort((a, b) => (a.name === prefer ? -1 : b.name === prefer ? 1 : 0)) : CANDIDATE_MODELS;
  const now = Date.now();
  const usable = order.filter((c) => (exhaustedUntil.get(c.name) || 0) <= now);
  for (const candidate of usable.length ? usable : order) {
    try {
      const response = await generateWithModel(candidate.name, prompt, candidate.timeout, temperature);
      const data = parseJson(response.text || '');
      if (validate(data)) return data;
      lastError = new Error(`Model ${candidate.name} returned an unexpected structure`);
    } catch (err: any) {
      const wait = quotaRetryMs(err);
      if (wait) {
        exhaustedUntil.set(candidate.name, Date.now() + wait);
        console.warn(`[API] ${candidate.name} is out of quota for ${Math.round(wait / 60000)} min — skipping it until then`);
        lastError = new Error('The free Gemini quota for today has run out on some models.');
      } else {
        console.warn(`[API] ${candidate.name} failed:`, err?.message || err);
        lastError = err;
      }
    }
  }
  throw lastError || new Error('All Gemini models failed');
}

// API: Generate Deck with Gemini AI
app.post('/api/generate-deck', async (req, res) => {
  const { topic, tone, themeId, slideCount, audience = 'General audience', autoTheme, style: rawStyle, rubric, talkMinutes, groupMembers, courseMaterial, sourcesSlide } = req.body || {};
  const style: 'classic' | 'cinematic' | 'showcase' | 'morph' = ['cinematic', 'showcase', 'morph'].includes(rawStyle) ? rawStyle : 'classic';

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({ error: 'A prompt topic is required to generate a presentation.' });
  }
  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized. Please ensure GEMINI_API_KEY is set.' });
  }

  const userPrompt = topic.trim().slice(0, 6000);
  // "auto" = let the planner pick colours that match the topic (ocean -> blues, forest -> greens...)
  const pickTheme = autoTheme === true || themeId === 'auto' || !(themeId && THEME_MAP[themeId]);
  const selector = slideCount === 'auto' || slideCount === undefined || slideCount === null ? null : Number(slideCount) || null;

  try {
    // Student tools from the prompt screen: rubric, talk length, group members
    const presenters: string[] = (Array.isArray(groupMembers) ? groupMembers : String(groupMembers || '').split(/[,\n]/))
      .map((n: any) => String(n).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 8);
    const minutes = Number(talkMinutes);
    const extras = {
      rubric: typeof rubric === 'string' && rubric.trim() ? rubric.trim().slice(0, 8000) : undefined,
      talkMinutes: Number.isFinite(minutes) && minutes > 0 && minutes <= 90 ? minutes : null,
      presenters,
    };
    const requirements = await analyzePrompt(askGeminiJson, userPrompt, selector, audience, extras);

    // Course material (privacy): kept in memory for THIS request only. Never written to disk,
    // never logged (only file counts), never stored in the deck or sent back to the browser.
    const files: CourseFile[] = (Array.isArray(courseMaterial) ? courseMaterial : [])
      .slice(0, 5)
      .map((f: any) => ({
        name: String(f?.name || 'file').slice(0, 80),
        kind: f?.kind === 'pdf' ? ('pdf' as const) : ('text' as const),
        text: typeof f?.text === 'string' ? f.text.slice(0, 40000) : undefined,
        data: f?.kind === 'pdf' && typeof f?.data === 'string' && f.data.length < 11_500_000 ? f.data : undefined,
      }))
      .filter((f: CourseFile) => f.text || f.data);
    if (files.length) {
      console.log(`[API] Course material: ${files.length} file(s), used for this deck only`);
      requirements.courseDigest = await digestCourseMaterial(askGeminiJson, files, requirements.topic);
      requirements.courseFiles = files.length;
    }
    console.log(`[API] Plan: ${requirements.slideCount} slides (${requirements.slideCountSource}), headings: ${requirements.headings.length}, formats: ${requirements.formatRequests.map((f) => `${f.kind}@${f.slide ?? '?'}`).join(', ') || 'none'}`);

    const blueprint = await planDeck(askGeminiJson, requirements, userPrompt, pickTheme, style);
    const theme = getResolved(getTheme((pickTheme && blueprint.themeId) || themeId || tone));
    console.log(`[API] Blueprint: ${blueprint.slides.map((s) => s.kind).join(' > ')} | theme ${theme.id}`);

    const raw = await writeSlides(askGeminiJson, requirements, blueprint, userPrompt, theme.name, style);
    const slides: any[] = normaliseSlides(raw, requirements, blueprint, theme.layoutSequence as string[]);

    // Live stock photos for every slide (unique per deck), and the brand's real logo in parallel
    const [photos, logo] = await Promise.all([
      resolveDeckImages(slides, requirements.topic),
      blueprint.brand.isBrand ? findLogo(blueprint.brand.name, blueprint.brand.domain).catch(() => null) : Promise.resolve(null),
    ]);
    const brand = { name: blueprint.brand.name, icon: blueprint.brand.icon, ...(logo ? { logoUrl: logo.url } : {}) };
    slides.forEach((s: any, i) => {
      const p = photos[i];
      s.imageUrl = p.url;
      s.imageCaption = p.caption;
      s.imageKeyword = p.alt;
      s.imageCredit = p.credit;
      s.imageSource = p.source;
      s.imageLink = p.link;
    });

    const checks = buildChecks(requirements, slides, blueprint);

    // APA Sources slide at the end (on unless the student turned it off). It keeps only the
    // course files' cleaned-up titles — never their contents.
    if (sourcesSlide !== false) {
      slides.push(makeSourcesSlide(files.map((f) => cleanFileTitle(f.name) + (f.name.match(/\.(pptx|docx|pdf|txt|md)$/i)?.[0] || ''))));
      checks.push({ label: 'Sources slide added (APA) — updates when you change photos', passed: true });
    }

    return res.json({
      title: requirements.deckTitle,
      subtitle: requirements.deckSubtitle || `${requirements.slideCount}-slide presentation`,
      theme: theme.id,
      style,
      brand,
      ...(requirements.talkMinutes ? { talkMinutes: requirements.talkMinutes } : {}),
      ...(presenters.length ? { presenters } : {}),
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
    const theme = getTheme(themeId || deck.theme);
    const slides = deck.slides;
    const images: any[] = new Array(slides.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < slides.length) {
        const i = next++;
        const s = slides[i];
        // Styled decks always use the photo; classic data slides draw a chart instead
        if (s.layout === 'references' || s.layout === 'econ-graph' || s.visualMode === '3d-model' || (s.visualMode === 'data-diagram' && (!deck.style || deck.style === 'classic'))) continue;
        const url = s.imageUrl || getStockImageForSlide(s.title || '', s.eyebrow || '', s.content || '', i, undefined, s.imageSearchQuery, s.visualSubject).url;
        images[i] = await fetchSlideImage(url);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);

    const logo = deck.brand?.logoUrl ? await fetchSlideImage(deck.brand.logoUrl) : null;
    const buffer = await buildPptx(deck, theme, images, logo);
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
