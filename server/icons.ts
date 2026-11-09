// Free icon lookup via the Iconify API (200k+ open-source icons, no key needed).
// https://iconify.design/docs/api/search.html
const cache = new Map<string, string | null>();

// Icon sets with a consistent, presentation-friendly style (checked in this order)
const PREFERRED_SETS = ['ph', 'tabler', 'lucide', 'mdi', 'material-symbols', 'fluent', 'carbon', 'game-icons'];

async function fetchJson(url: string, timeoutMs = 5000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'VividDeck/1.0 (presentation generator)' } });
    if (!res.ok) throw new Error(`Iconify responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Find one icon id (e.g. "ph:waves") for a word or short phrase. Returns null if none found. */
export async function findIcon(word: string): Promise<string | null> {
  const q = (word || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
  if (!q) return null;
  if (cache.has(q)) return cache.get(q)!;
  try {
    const data = await fetchJson(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=64`);
    const icons: string[] = Array.isArray(data?.icons) ? data.icons : [];
    let pick: string | null = null;
    for (const set of PREFERRED_SETS) {
      // Prefer plain/outline icons over "-fill", "-duotone" etc. within a set
      const inSet = icons.filter((i) => i.startsWith(`${set}:`));
      pick = inSet.find((i) => !/-(fill|bold|duotone|thin|light)$/.test(i)) || inSet[0] || null;
      if (pick) break;
    }
    pick = pick || icons[0] || null;
    // Retry with only the first word for two-word phrases
    if (!pick && q.includes(' ')) pick = await findIcon(q.split(' ')[0]);
    cache.set(q, pick);
    return pick;
  } catch (err: any) {
    console.warn(`[icons] search failed for "${q}":`, err?.message || err);
    return null;
  }
}

/** Resolve many words at once (deduplicated, 6 requests at a time). */
export async function findIcons(words: string[]): Promise<Map<string, string | null>> {
  const unique = Array.from(new Set(words.map((w) => (w || '').trim().toLowerCase()).filter(Boolean)));
  const out = new Map<string, string | null>();
  let next = 0;
  const worker = async () => {
    while (next < unique.length) {
      const w = unique[next++];
      out.set(w, await findIcon(w));
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

/** URL of a coloured SVG for an Iconify id — works directly in <img src>. */
export function iconUrl(id: string, color: string): string {
  const [prefix, name] = id.split(':');
  return `https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(color)}`;
}
