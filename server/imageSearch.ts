// Live stock-photo search used by server.ts.
// Provider order: Pexels (if PEXELS_API_KEY) -> Unsplash (if UNSPLASH_ACCESS_KEY)
//                 -> Openverse (free, no key) -> Wikimedia Commons (free, no key)
//                 -> built-in curated library (always works).
import { ALL_STOCK_PHOTOS, getStockImageForSlide } from '../src/utils/stockImages.ts';

export interface ImageResult {
  url: string;
  thumb: string;
  alt: string;
  credit: string;
  source: string;
  link?: string;
  width?: number;
  height?: number;
  /** Keywords the photo site attached to the photo (used to check it matches the slide) */
  tags?: string[];
}

const UA = 'VividDeck/1.0 (student presentation generator; Google AI Studio app)';
const cache = new Map<string, { at: number; results: ImageResult[] }>();
const CACHE_MS = 1000 * 60 * 30;

const STOP_WORDS = new Set(
  'a an and the of for with in on to from by at as is are be this that these those our your their its into over under about slide presentation deck image photo picture showing visual clean modern professional high quality landscape 16 9 style editorial lighting'.split(
    ' '
  )
);

/** Shorten long AI-written queries to the 2-5 words stock sites search best with. */
export function simplifyQuery(q: string, maxWords = 5): string {
  const words = (q || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, maxWords).join(' ');
}

async function fetchJson(url: string, headers: Record<string, string> = {}, timeoutMs = 7000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${new URL(url).hostname} responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(s: string): string {
  return (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}

async function searchPexels(q: string, n: number): Promise<ImageResult[]> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  const data = await fetchJson(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${Math.min(n, 30)}&orientation=landscape`,
    { Authorization: key }
  );
  return (data.photos || []).map((p: any) => ({
    url: p.src?.large2x || p.src?.large || p.src?.original,
    thumb: p.src?.medium || p.src?.small,
    alt: p.alt || q,
    credit: p.photographer || 'Pexels',
    source: 'Pexels',
    link: p.url,
    width: p.width,
    height: p.height,
  }));
}

async function searchUnsplash(q: string, n: number): Promise<ImageResult[]> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return [];
  const data = await fetchJson(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=${Math.min(n, 30)}&orientation=landscape&content_filter=high`,
    { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' }
  );
  return (data.results || []).map((p: any) => ({
    url: `${p.urls?.raw}&w=1600&q=80&fm=jpg&fit=crop&ar=16:9`,
    thumb: p.urls?.small,
    alt: p.alt_description || p.description || q,
    credit: p.user?.name || 'Unsplash',
    source: 'Unsplash',
    link: p.links?.html,
    width: p.width,
    height: p.height,
    tags: (p.tags || []).map((t: any) => String(t?.title || '')).filter(Boolean),
  }));
}

async function searchOpenverse(q: string, n: number): Promise<ImageResult[]> {
  const data = await fetchJson(
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=${Math.min(n + 6, 20)}&license_type=commercial&mature=false&aspect_ratio=wide&size=large`
  );
  return (data.results || [])
    .filter((p: any) => p.url && /\.(jpe?g|png)(\?|$)/i.test(p.url))
    .map((p: any) => ({
      url: p.url,
      thumb: p.thumbnail || p.url,
      alt: p.title || q,
      credit: p.creator || p.provider || 'Openverse',
      source: `Openverse${p.provider ? ` / ${p.provider}` : ''}`,
      link: p.foreign_landing_url,
      width: p.width,
      height: p.height,
      tags: (p.tags || []).map((t: any) => String(t?.name || '')).filter(Boolean).slice(0, 15),
    }));
}

async function searchWikimedia(q: string, n: number): Promise<ImageResult[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${q} filetype:bitmap`,
    gsrlimit: String(Math.min(n + 10, 30)),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1600',
  });
  const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`);
  const pages = Object.values(data?.query?.pages || {}) as any[];
  return pages
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((p) => ({ p, info: p.imageinfo?.[0] }))
    .filter(({ info }) => info && /image\/(jpeg|png)/.test(info.mime) && info.width >= 800 && info.width > info.height)
    .map(({ p, info }) => ({
      url: info.thumburl || info.url,
      thumb: (info.thumburl || info.url).replace(/\/\d+px-/, '/480px-'),
      alt: stripHtml(info.extmetadata?.ImageDescription?.value || p.title?.replace(/^File:/, '').replace(/\.\w+$/, '') || q).slice(0, 140),
      credit: stripHtml(info.extmetadata?.Artist?.value || 'Wikimedia Commons').slice(0, 60),
      source: 'Wikimedia Commons',
      link: info.descriptionurl,
      width: info.width,
      height: info.height,
    }));
}

function searchLibrary(q: string, n: number): ImageResult[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = ALL_STOCK_PHOTOS.map((p) => {
    const hay = `${p.alt} ${p.caption} ${p.tags.join(' ')} ${p.category}`.toLowerCase();
    return { p, score: terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0) };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, n).map(({ p }) => ({
    url: p.url,
    thumb: p.url.replace('w=1600', 'w=480'),
    alt: p.alt,
    credit: 'Unsplash (built-in library)',
    source: 'Library',
  }));
}

/** Search all providers until we have `count` unique landscape photos. */
export async function searchImages(rawQuery: string, count = 12): Promise<ImageResult[]> {
  const q = simplifyQuery(rawQuery) || rawQuery.trim();
  if (!q) return [];
  const cacheKey = `${q}|${count}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.results;

  const providers: [string, (q: string, n: number) => Promise<ImageResult[]>][] = [
    ['pexels', searchPexels],
    ['unsplash', searchUnsplash],
    ['openverse', searchOpenverse],
    ['wikimedia', searchWikimedia],
  ];

  const out: ImageResult[] = [];
  const seen = new Set<string>();
  const add = (list: ImageResult[]) => {
    for (const r of list) {
      if (!r.url || seen.has(r.url)) continue;
      seen.add(r.url);
      out.push(r);
    }
  };

  // Ask the main libraries at the same time (more variety), then put the best matches first
  const first = await Promise.allSettled(providers.slice(0, 3).map(([, fn]) => fn(q, count)));
  first.forEach((r, k) => (r.status === 'fulfilled' ? add(r.value) : console.warn(`[images] ${providers[k][0]} search failed for "${q}":`, (r.reason as any)?.message || r.reason)));
  if (out.length < count) {
    try {
      add(await searchWikimedia(q, count));
    } catch (err: any) {
      console.warn(`[images] wikimedia search failed for "${q}":`, err?.message || err);
    }
  }
  const ranked = out.map((r, k) => ({ r, s: matchScore(r, q, '', k, out.length) })).sort((a, b) => b.s - a.s).map((x) => x.r);
  out.length = 0;
  out.push(...ranked);
  // Retry with a shorter query if nothing came back
  if (out.length === 0) {
    const shorter = simplifyQuery(q, 2);
    if (shorter && shorter !== q) {
      for (const [name, fn] of providers) {
        if (out.length >= count) break;
        try {
          add(await fn(shorter, count));
        } catch (err: any) {
          console.warn(`[images] ${name} retry failed for "${shorter}":`, err?.message || err);
        }
      }
    }
  }
  if (out.length < count) add(searchLibrary(q, count - out.length));

  const results = out.slice(0, count);
  if (results.length) {
    cache.set(cacheKey, { at: Date.now(), results });
    if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  }
  return results;
}

// ---------------------------------------------------------------- matching photos to slides
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '').slice(0, 7);
const wordsOf = (s: string) =>
  new Set(
    (s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/[\s-]+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
      .map(stem)
  );

/**
 * How well a photo matches a slide, from the photo's description and tags.
 * Subject words (the photo query / visual subject) count most, then the slide's title and text.
 */
export function matchScore(photo: ImageResult, subject: string, context: string, rank: number, of: number): number {
  const hay = wordsOf(`${photo.alt} ${(photo.tags || []).join(' ')}`);
  const subj = [...wordsOf(subject)];
  const ctx = [...wordsOf(context)].filter((w) => !subj.includes(w));
  const subjHits = subj.filter((w) => hay.has(w)).length;
  const ctxHits = ctx.filter((w) => hay.has(w)).length;
  let score = subj.length ? (subjHits / subj.length) * 6 : 0;
  score += Math.min(ctxHits, 4) * 0.6;
  score += (1 - rank / Math.max(1, of)) * 0.8; // the photo site's own relevance order
  if (photo.source === 'Unsplash') score += 0.6; // usually the best-looking photos
  if (photo.width && photo.height && photo.width / photo.height < 1.2) score -= 1; // not landscape
  if (photo.width && photo.width < 1000) score -= 0.8; // too small for a full slide
  return score;
}

/** Pick one unique, relevant photo per slide (no photo is reused within a deck). */
export async function resolveDeckImages(
  slides: { title: string; eyebrow?: string; content?: string; imageSearchQuery?: string; visualSubject?: string; bulletPoints?: { title?: string }[] }[],
  topic: string
): Promise<(ImageResult & { caption: string })[]> {
  const queries = slides.map((s) => s.imageSearchQuery || s.visualSubject || `${s.title} ${topic}`);

  // Gather candidates from several photo libraries for variety, 3 slides at a time
  const candidates: ImageResult[][] = new Array(slides.length).fill(null).map(() => []);
  let next = 0;
  const gather = async (i: number) => {
    const q = simplifyQuery(queries[i]) || queries[i];
    const seen = new Set<string>();
    const out: ImageResult[] = [];
    const add = (list: ImageResult[]) => list.forEach((r) => r.url && !seen.has(r.url) && (seen.add(r.url), out.push(r)));
    const tries: [string, Promise<ImageResult[]>][] = [
      ['unsplash', searchUnsplash(q, 15)],
      ['openverse', searchOpenverse(q, 8)],
      ['pexels', searchPexels(q, 10)],
    ];
    const settled = await Promise.allSettled(tries.map((t) => t[1]));
    settled.forEach((r, k) => (r.status === 'fulfilled' ? add(r.value) : console.warn(`[images] ${tries[k][0]} failed for "${q}":`, (r.reason as any)?.message || r.reason)));
    if (out.length < 4) {
      // Fewer words, then Wikimedia, then the slide title
      const shorter = simplifyQuery(q, 2);
      if (shorter && shorter !== q) await searchUnsplash(shorter, 12).then(add).catch(() => {});
      if (out.length < 4) await searchWikimedia(q, 8).then(add).catch(() => {});
      if (out.length < 2 && slides[i].title) await searchImages(`${slides[i].title} ${simplifyQuery(topic, 2)}`, 6).then(add).catch(() => {});
    }
    return out;
  };
  const worker = async () => {
    while (next < slides.length) {
      const i = next++;
      try {
        candidates[i] = await gather(i);
      } catch {
        candidates[i] = [];
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // Best match first; the most specific slides choose first so they get their best photo
  const used = new Set<string>();
  const picks: ((ImageResult & { caption: string }) | null)[] = new Array(slides.length).fill(null);
  const scored = slides.map((s, i) => {
    const subject = `${queries[i]} ${s.visualSubject || ''}`;
    const context = `${s.title} ${s.eyebrow || ''} ${(s.bulletPoints || []).map((b) => b.title || '').join(' ')} ${topic}`;
    const list = candidates[i]
      .filter((c) => c.source !== 'Library')
      .map((c, r) => ({ c, score: matchScore(c, subject, context, r, candidates[i].length) }))
      .sort((a, b) => b.score - a.score);
    return { i, list };
  });
  scored.sort((a, b) => (b.list[0]?.score || 0) - (a.list[0]?.score || 0));
  for (const { i, list } of scored) {
    const best = list.find((x) => !used.has(x.c.url));
    if (best) {
      used.add(best.c.url);
      picks[i] = { ...best.c, caption: best.c.alt };
    }
  }
  return slides.map((s, i) => {
    if (picks[i]) return picks[i]!;
    const lib = getStockImageForSlide(s.title || '', s.eyebrow || '', s.content || '', i, undefined, queries[i], s.visualSubject, used);
    used.add(lib.url);
    return { url: lib.url, thumb: lib.url, alt: lib.alt, caption: lib.caption, credit: 'Unsplash (built-in library)', source: 'Library' };
  });
}

/**
 * Find a real logo for a brand/company/organisation.
 * 1) Wikimedia Commons logo files (clean, high-res PNG renders of SVG logos)
 * 2) The website's own icon via Google's favicon service
 */
export async function findLogo(name: string, domain?: string | null): Promise<{ url: string; source: string } | null> {
  const clean = (name || '').trim();
  if (clean) {
    try {
      const params = new URLSearchParams({
        action: 'query',
        format: 'json',
        origin: '*',
        generator: 'search',
        gsrnamespace: '6',
        gsrsearch: `${clean} logo`,
        gsrlimit: '15',
        prop: 'imageinfo',
        iiprop: 'url|size|mime',
        iiurlwidth: '512',
      });
      const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`, {}, 6000);
      const words = clean.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
      const pages = (Object.values(data?.query?.pages || {}) as any[]).sort((a, b) => (a.index || 0) - (b.index || 0));
      // Prefer the official logo file: an SVG whose name is little more than "<brand> logo"
      const scored = pages
        .map((p) => {
          const title = String(p.title || '').toLowerCase().replace(/^file:/, '').replace(/\.\w+$/, '');
          const info = p.imageinfo?.[0];
          if (!info || !/logo/.test(title) || !words.every((w) => title.includes(w)) || !/image\/(svg\+xml|png)/.test(info.mime || '')) return null;
          const extra = title.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && w !== 'logo' && !words.includes(w) && !/^(s|the|official)$/.test(w)).length;
          const bad = /(sign|store|restaurant|building|photo|truck|cup|bag|wrapper|menu|old|former|historic|vintage|parody)/.test(title) ? 5 : 0;
          return { p, score: (info.mime === 'image/svg+xml' ? 2 : 0) - extra - bad };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => b.score - a.score) as { p: any; score: number }[];
      const hit = scored[0] && scored[0].score >= -1 ? scored[0].p : null;
      const info = hit?.imageinfo?.[0];
      if (info) return { url: info.thumburl || info.url, source: 'Wikimedia Commons' };
    } catch {
      /* fall through to the site icon */
    }
  }
  const d = (domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) {
    return { url: `https://www.google.com/s2/favicons?domain=${d}&sz=256`, source: d };
  }
  return null;
}
