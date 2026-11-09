// Fact research so slides use real information instead of made-up numbers.
// 1) Gemini + Grounding with Google Search (uses the same GEMINI_API_KEY; has its own quota)
// 2) Wikipedia (free, no key) — always tried, and the fallback if grounding is unavailable
import type { DeckSource } from '../src/types/presentation.ts';

const UA = 'VividDeck/1.0 (student presentation generator; Google AI Studio app)';

export interface ResearchResult {
  notes: string; // plain-text facts given to the slide writer
  sources: DeckSource[];
  grounded: boolean; // true if Google Search grounding worked
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${label} timed out`)), ms))]);
}

async function fetchJson(url: string, timeoutMs = 7000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${new URL(url).hostname} responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function wikipediaResearch(topic: string): Promise<{ notes: string; sources: DeckSource[] }> {
  const search = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=2&format=json&origin=*`
  );
  const titles: string[] = (search?.query?.search || []).map((r: any) => r.title).slice(0, 2);
  if (!titles.length) return { notes: '', sources: [] };
  const data = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=1800&titles=${encodeURIComponent(titles.join('|'))}&format=json&origin=*`
  );
  const pages = Object.values(data?.query?.pages || {}) as any[];
  const notes: string[] = [];
  const sources: DeckSource[] = [];
  for (const p of pages) {
    if (!p?.extract) continue;
    notes.push(`From Wikipedia "${p.title}": ${p.extract.replace(/\s+/g, ' ').trim()}`);
    sources.push({ title: p.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, publisher: 'Wikipedia' });
  }
  return { notes: notes.join('\n\n'), sources };
}

async function groundedResearch(ai: any, models: string[], topic: string, userPrompt: string): Promise<{ notes: string; sources: DeckSource[] }> {
  const prompt = `Research this presentation topic using Google Search and report accurate, current facts.
TOPIC: ${topic}
FULL REQUEST: """${userPrompt}"""

Return plain text (no markdown tables):
FACTS: 10-14 short bullet facts with specific numbers, dates, names and places. Include the year each statistic refers to.
DATA: 1-3 small datasets that would make good charts, each as "Dataset title (unit, year): label = value; label = value; ..." with 3-6 points.
Only include information you found in search results.`;

  let lastErr: any;
  for (const model of models) {
    try {
      const response: any = await withTimeout(
        ai.models.generateContent({ model, contents: prompt, config: { tools: [{ googleSearch: {} }], temperature: 0.2 } }),
        35000,
        `Grounded research (${model})`
      );
      const text: string = response?.text || '';
      if (!text.trim()) throw new Error('empty grounded response');
      const chunks: any[] = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const seen = new Set<string>();
      const sources: DeckSource[] = [];
      for (const c of chunks) {
        const uri = c?.web?.uri;
        const title = c?.web?.title || c?.web?.domain || 'Web source';
        if (!uri || seen.has(title)) continue;
        seen.add(title);
        sources.push({ title, url: uri, publisher: c?.web?.domain || title });
      }
      return { notes: text.slice(0, 5000), sources: sources.slice(0, 8) };
    } catch (err: any) {
      lastErr = err;
      console.warn(`[research] Google Search grounding failed with ${model}:`, err?.message || err);
    }
  }
  throw lastErr || new Error('grounding unavailable');
}

export async function researchTopic(ai: any, models: string[], topic: string, userPrompt: string): Promise<ResearchResult> {
  const [g, w] = await Promise.allSettled([
    ai ? groundedResearch(ai, models, topic, userPrompt) : Promise.reject(new Error('no Gemini')),
    wikipediaResearch(topic),
  ]);
  const notes: string[] = [];
  const sources: DeckSource[] = [];
  if (g.status === 'fulfilled' && g.value.notes) {
    notes.push(`WEB RESEARCH (Google Search):\n${g.value.notes}`);
    sources.push(...g.value.sources);
  }
  if (w.status === 'fulfilled' && w.value.notes) {
    notes.push(`ENCYCLOPEDIA:\n${w.value.notes}`);
    sources.push(...w.value.sources);
  } else if (w.status === 'rejected') {
    console.warn('[research] Wikipedia lookup failed:', (w.reason as any)?.message || w.reason);
  }
  return { notes: notes.join('\n\n').slice(0, 7000), sources, grounded: g.status === 'fulfilled' };
}
