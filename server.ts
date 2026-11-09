import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { getStockImageForSlide } from './src/utils/stockImages.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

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
  'three-pillars',
  'metric-trio',
  'timeline-milestone',
  'quote-spotlight',
  'showcase-fullscreen',
];

const VALID_ARCHETYPES = [
  'sculpted-ribbon',
  'organic-bloom',
  'crystalline-gem',
  'serene-arch',
  'harmony-globe',
  'fluid-wave',
];

const VALID_MATERIALS = [
  'champagne',
  'rose-quartz',
  'sage',
  'alabaster',
  'pearl',
  'terracotta',
];

const VALID_TRANSITIONS = [
  'glass-fade',
  'depth-zoom',
  'parallax-orbit',
  'isometric-reveal',
  'cube-flip',
];

// Helper: Call Gemini model with timeout
async function generateWithModel(modelName: string, prompt: string, timeoutMs: number) {
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const callPromise = ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      temperature: 0.7,
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Model ${modelName} timed out after ${timeoutMs}ms`)), timeoutMs)
  );

  return Promise.race([callPromise, timeoutPromise]);
}

// API: Generate Deck with Gemini AI
app.post('/api/generate-deck', async (req, res) => {
  const { topic, tone = 'cashmere', slideCount = 5, audience = 'Executive and business stakeholders' } = req.body;

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({ error: 'A prompt topic is required to generate a presentation.' });
  }

  if (!ai) {
    return res.status(500).json({ error: 'Gemini API is not initialized. Please ensure GEMINI_API_KEY is set.' });
  }

  const targetCount = Math.min(Math.max(Number(slideCount) || 5, 3), 8);

  const prompt = `You are an elite, world-class presentation designer and executive strategist.
Follow these VISUAL DESIGN AND IMAGE CONSISTENCY RULES to generate a cohesive, professional 16:9 presentation deck:

VISUAL DESIGN AND IMAGE CONSISTENCY RULES:
1. Establish a presentation-wide design system:
   - A consistent colour palette of 3–5 colours (primary, secondary, accent, surface, text)
   - One consistent photography or illustration style (e.g., "Warm natural daylight, clean architectural lines, muted editorial tones, landscape 16:9")
   - Consistent typography, margins, spacing and alignment
   - A clear visual hierarchy and 16:9 widescreen format
2. Analyse each slide's specific message and identify the most relevant visual subject.
3. For every slide, create a specific image search query based on the actual content of that slide, rather than reusing the user's overall presentation topic.
4. Prefer high-quality, relevant images with consistent lighting, colour treatment, perspective and composition. Prefer landscape images for wide layouts.
5. Use a mix of visual layouts:
   - Slide 1: Full-bleed hero photography for opening slides ("hero-full" or "hero-split")
   - Slide 2: Large editorial images for important ideas ("editorial-split")
   - Slide 3: Charts, diagrams and icons when they communicate better than photography ("chart-metric")
   - Slide 4: Smaller supporting images for explanatory slides ("supporting-aside" or "three-pillars")
   - Slide 5+: Forward roadmap or executive quote ("quote-spotlight" or "timeline-milestone")
6. Never select an image solely because it contains a keyword from the prompt. It must visually support the slide's message.
7. Avoid repeating the same image, unrelated stock photos, inconsistent illustration styles and excessive decoration.
8. Preserve whitespace and ensure text remains readable. Images must not overlap titles, body text or key data.
9. If no relevant image is available, use a suitable generated visual or a clean graphic layout instead.
10. Keep the design system consistent across all slides, while varying the composition enough to avoid repetition.

USER PROMPT: "${topic.trim()}"
TONE: "${tone}"
AUDIENCE: "${audience}"
EXACT SLIDE COUNT: ${targetCount} slides.

Respond strictly in valid JSON matching this schema:
{
  "title": "Presentation Title",
  "subtitle": "Presentation Subtitle",
  "theme": "${tone}",
  "designSystem": {
    "name": "Name of Design System Style",
    "palette": {
      "primary": "#1e293b",
      "secondary": "#475569",
      "accent": "#d97706",
      "surface": "#ffffff",
      "text": "#0f172a"
    },
    "photographyStyle": "Natural ambient daylight, architectural perspective, muted editorial tones, landscape 16:9",
    "typography": {
      "headingFont": "Playfair Display, serif",
      "bodyFont": "Inter, sans-serif"
    }
  },
  "slides": [
    {
      "id": "slide-1",
      "title": "Slide Title",
      "eyebrow": "01 / SECTION",
      "subtitle": "Slide Subtitle",
      "content": "Deep strategic paragraph...",
      "visualSubject": "Specific visual subject analyzed specifically for this slide (e.g. Modern autonomous robotics in high-precision laboratory)",
      "imageSearchQuery": "autonomous robotics precision laboratory clean lighting",
      "visualLayoutType": "hero-full",
      "bulletPoints": [
        { "title": "Point 1", "desc": "Description..." },
        { "title": "Point 2", "desc": "Description..." },
        { "title": "Point 3", "desc": "Description..." }
      ],
      "metrics": [
        { "label": "Metric 1", "value": "Val 1", "trend": "Trend 1", "change": "+X%" },
        { "label": "Metric 2", "value": "Val 2", "trend": "Trend 2", "change": "+X%" },
        { "label": "Metric 3", "value": "Val 3", "trend": "Trend 3", "change": "+X%" }
      ],
      "quote": {
        "text": "Quote text",
        "author": "Author Name",
        "role": "Role & Company"
      },
      "layout": "hero-split",
      "threeArchetype": "sculpted-ribbon",
      "threeSettings": {
        "material": "champagne",
        "cameraAngle": "cinematic",
        "animationSpeed": 0.8,
        "wireframe": false,
        "exploded": 0
      },
      "speakerNotes": "Actionable presenter notes...",
      "transition": "glass-fade"
    }
  ]
}`;

  // Fleet of responsive Flash models tested for real-time deck generation
  const candidateModels = [
    { name: 'gemini-3-flash-preview', timeout: 55000 },
    { name: 'gemini-3.5-flash', timeout: 55000 },
    { name: 'gemini-flash-lite-latest', timeout: 55000 },
    { name: 'gemini-3.8-flash', timeout: 60000 },
  ];

  let lastError: any = null;

  for (const candidate of candidateModels) {
    try {
      console.log(`[API] Attempting deck generation with model: ${candidate.name}...`);
      const response = await generateWithModel(candidate.name, prompt, candidate.timeout);

      const responseText = response.text?.trim() || '';
      let cleanJson = responseText;
      if (cleanJson.startsWith('```json')) {
        cleanJson = cleanJson.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanJson.startsWith('```')) {
        cleanJson = cleanJson.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsedDeck = JSON.parse(cleanJson);

      if (parsedDeck && Array.isArray(parsedDeck.slides) && parsedDeck.slides.length > 0) {
        // Track used image URLs within this presentation to strictly enforce Rule 7 (Zero duplicate images)
        const usedImageUrls = new Set<string>();

        // Layout mapping to satisfy Rule 5: Mix of visual layouts
        const layoutSequence = [
          'hero-split',
          'editorial-split',
          'chart-metric',
          'three-pillars',
          'quote-spotlight',
          'timeline-milestone',
        ];

        // Validate and sanitize slides to ensure full compatibility with the visual design system
        parsedDeck.slides = parsedDeck.slides.map((s: any, idx: number) => {
          const visualLayoutType = s.visualLayoutType || (idx === 0 ? 'hero-full' : idx === 2 ? 'chart-metric' : 'editorial-split');
          const visualSubject = s.visualSubject || `${s.title} visual representation`;
          const imageSearchQuery = s.imageSearchQuery || `${topic} ${s.title}`;

          const resolvedStock = getStockImageForSlide(
            s.title || '',
            s.eyebrow || '',
            s.content || '',
            idx,
            s.imageUrl,
            imageSearchQuery,
            visualSubject,
            usedImageUrls
          );

          // Mark image as used in this deck so no duplicate photo is picked
          usedImageUrls.add(resolvedStock.url);

          const slideLayout =
            s.layout && (VALID_LAYOUTS.includes(s.layout) || ['hero-full', 'editorial-split', 'supporting-aside', 'chart-metric', 'graphic-card'].includes(s.layout))
              ? s.layout
              : layoutSequence[idx % layoutSequence.length];

          return {
            id: s.id || `slide-${Date.now()}-${idx + 1}`,
            title: s.title || `Slide ${idx + 1}`,
            eyebrow: s.eyebrow || `0${idx + 1} / STRATEGY`,
            subtitle: s.subtitle || '',
            content: s.content || '',
            visualSubject,
            imageSearchQuery,
            visualLayoutType,
            bulletPoints: Array.isArray(s.bulletPoints) && s.bulletPoints.length > 0
              ? s.bulletPoints.slice(0, 3).map((b: any) => ({
                  title: typeof b === 'string' ? b : b.title || 'Key Principle',
                  desc: typeof b === 'string' ? '' : b.desc || '',
                }))
              : [
                  { title: 'Core Advantage', desc: 'Accelerated execution across workflows.' },
                  { title: 'System Scalability', desc: 'Predictable high-availability performance.' },
                  { title: 'Measurable Value', desc: 'Concrete operational return on investment.' },
                ],
            metrics: Array.isArray(s.metrics) && s.metrics.length > 0
              ? s.metrics.slice(0, 3).map((m: any) => ({
                  label: m.label || 'Efficiency',
                  value: m.value || '+25%',
                  trend: m.trend || 'Benchmark',
                  change: m.change || '+10%',
                }))
              : [
                  { label: 'Uplift', value: '+35%', trend: 'Operational growth', change: 'Positive' },
                  { label: 'Cycle Time', value: '-42%', trend: 'Reduction', change: 'Optimized' },
                  { label: 'Adoption', value: '88%', trend: 'Enterprise rate', change: 'Strong' },
                ],
            quote: s.quote && typeof s.quote.text === 'string'
              ? s.quote
              : {
                  text: 'The best competitive advantage is clarity of purpose executed with relentless precision.',
                  author: 'Executive Leadership',
                  role: 'Strategic Advisory Council',
                },
            layout: slideLayout,
            threeArchetype: VALID_ARCHETYPES.includes(s.threeArchetype)
              ? s.threeArchetype
              : VALID_ARCHETYPES[idx % VALID_ARCHETYPES.length],
            threeSettings: {
              material: VALID_MATERIALS.includes(s.threeSettings?.material)
                ? s.threeSettings.material
                : VALID_MATERIALS[idx % VALID_MATERIALS.length],
              cameraAngle: s.threeSettings?.cameraAngle || 'cinematic',
              animationSpeed: s.threeSettings?.animationSpeed || 0.8,
              wireframe: Boolean(s.threeSettings?.wireframe),
              exploded: typeof s.threeSettings?.exploded === 'number' ? s.threeSettings.exploded : 0,
            },
            speakerNotes: s.speakerNotes || 'Deliver this slide with poise, emphasizing the strategic metrics and core principles.',
            transition: VALID_TRANSITIONS.includes(s.transition) ? s.transition : 'glass-fade',
            imageUrl: resolvedStock.url,
            imageCaption: resolvedStock.caption,
            imageKeyword: resolvedStock.alt,
            visualMode: s.visualMode || (slideLayout === 'chart-metric' ? 'data-diagram' : 'stock-image'),
          };
        });

        const designSystem = parsedDeck.designSystem || {
          name: 'Executive Editorial Suite',
          palette: {
            primary: '#1e293b',
            secondary: '#475569',
            accent: '#d97706',
            surface: '#ffffff',
            text: '#0f172a',
          },
          photographyStyle: 'Natural ambient daylight, clean architectural lines, muted editorial tones, landscape 16:9',
          typography: {
            headingFont: 'Playfair Display, serif',
            bodyFont: 'Inter, sans-serif',
          },
        };

        console.log(`[API] Successfully generated deck with ${parsedDeck.slides.length} slides and design system using ${candidate.name}`);
        return res.json({
          title: parsedDeck.title || topic,
          subtitle: parsedDeck.subtitle || 'Executive Strategy Presentation',
          theme: parsedDeck.theme || tone,
          designSystem,
          slides: parsedDeck.slides,
        });
      }
    } catch (err: any) {
      console.warn(`[API] Error with candidate model ${candidate.name}:`, err?.message || err);
      lastError = err;
    }
  }

  // If all Gemini candidate models failed, return clean error to frontend
  console.error('[API] All Gemini models failed to generate presentation:', lastError);
  return res.status(500).json({
    error: `Unable to generate presentation with Gemini. ${lastError?.message || 'Please check your connection and try again.'}`,
  });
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
