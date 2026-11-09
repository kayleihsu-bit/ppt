// Topic-matched theme engine.
// 1) Gemini "art director" proposes colours, fonts, layout style and motifs for the topic.
// 2) A built-in colour database (below) gives reliable reference colours for common topics
//    and is the fallback when Gemini is unavailable.
// 3) Everything is passed through contrast checks so text is always readable.
import type { ThemeConfig } from '../src/types/presentation.ts';
import { buildCustomTheme, THEME_FAMILIES, AVAILABLE_FONTS, luminance } from '../src/data/themes.ts';

// ------------------------------------------------------------------ colour maths
export function hexToHsl(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let hue = 0,
    sat = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue *= 60;
  }
  return [hue, sat, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16),
    pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function contrast(a: string, b: string): number {
  const la = luminance(a),
    lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Nudge a colour lighter/darker until it reaches the contrast target against bg. */
export function ensureContrast(fg: string, bg: string, target: number): string {
  if (contrast(fg, bg) >= target) return fg;
  const [h, s, l0] = hexToHsl(fg);
  const goLighter = luminance(bg) < 0.25;
  for (let step = 1; step <= 20; step++) {
    const l = goLighter ? Math.min(1, l0 + step * 0.04) : Math.max(0, l0 - step * 0.04);
    const c = hslToHex(h, s, l);
    if (contrast(c, bg) >= target) return c;
  }
  return goLighter ? '#ffffff' : '#111111';
}

const HEX = /^#[0-9a-f]{6}$/i;
const validHex = (v: any): string | null => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : null);

// ------------------------------------------------------------------ colour database
// Reference colours for common topics: [primary, secondary, accent], plus mood + motifs.
export interface TopicPalette {
  keys: string[];
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  mode: 'light' | 'dark';
  family: string;
  photoColor: string; // Pexels colour filter
  motifs: string[]; // icon search words
  generic?: boolean; // broad category: loses to a more specific topic match
}

export const TOPIC_PALETTES: TopicPalette[] = [
  { keys: ['ocean', 'sea', 'marine', 'underwater', 'coral reef', 'whale', 'dolphin', 'shark', 'tide'], name: 'Deep Ocean', primary: '#0b4f8a', secondary: '#1ca3c7', accent: '#2dd4bf', mode: 'light', family: 'fullbleed', photoColor: 'blue', motifs: ['wave', 'fish', 'anchor'] },
  { keys: ['beach', 'coast', 'island', 'tropical', 'surf', 'vacation', 'summer'], name: 'Sandy Shore', primary: '#0e7490', secondary: '#f4e3c1', accent: '#f59e0b', mode: 'light', family: 'split', photoColor: 'turquoise', motifs: ['palm tree', 'sun', 'wave'] },
  { keys: ['lake', 'river', 'water', 'rain', 'hydro', 'drinking water'], name: 'Fresh Water', primary: '#0369a1', secondary: '#7dd3fc', accent: '#0ea5e9', mode: 'light', family: 'minimal', photoColor: 'blue', motifs: ['water drop', 'wave', 'rain'] },
  { keys: ['forest', 'tree', 'woods', 'rainforest', 'jungle', 'deforestation', 'nature', 'national park', 'hiking'], name: 'Forest Canopy', primary: '#14532d', secondary: '#65a30d', accent: '#a3e635', mode: 'light', family: 'elegant', photoColor: 'green', motifs: ['tree', 'leaf', 'pine'] },
  { keys: ['plant', 'garden', 'botany', 'flower', 'spring', 'gardening', 'agriculture', 'farm', 'crop'], name: 'Garden Bloom', primary: '#3f6212', secondary: '#bef264', accent: '#ec4899', mode: 'light', family: 'playful', photoColor: 'green', motifs: ['sprout', 'flower', 'leaf'] },
  { keys: ['environment', 'climate', 'sustainab', 'recycl', 'green energy', 'eco', 'carbon', 'pollution', 'earth day'], name: 'Eco Green', primary: '#166534', secondary: '#86efac', accent: '#0ea5e9', mode: 'light', family: 'corporate', photoColor: 'green', motifs: ['recycle', 'leaf', 'earth'], generic: true },
  { keys: ['desert', 'sahara', 'dune', 'canyon', 'arid'], name: 'Desert Dunes', primary: '#9a3412', secondary: '#fcd9a8', accent: '#d97706', mode: 'light', family: 'fullbleed', photoColor: 'orange', motifs: ['cactus', 'sun', 'mountain'] },
  { keys: ['mountain', 'alps', 'everest', 'climbing', 'ski', 'snowboard'], name: 'Alpine', primary: '#334155', secondary: '#cbd5e1', accent: '#0ea5e9', mode: 'light', family: 'fullbleed', photoColor: 'white', motifs: ['mountain', 'snowflake', 'compass'] },
  { keys: ['winter', 'snow', 'ice', 'arctic', 'antarctic', 'polar', 'glacier', 'frozen'], name: 'Arctic Ice', primary: '#1e3a5f', secondary: '#e0f2fe', accent: '#38bdf8', mode: 'light', family: 'minimal', photoColor: 'white', motifs: ['snowflake', 'mountain', 'penguin'] },
  { keys: ['autumn', 'fall', 'harvest', 'thanksgiving', 'pumpkin'], name: 'Autumn Harvest', primary: '#7c2d12', secondary: '#fdba74', accent: '#ca8a04', mode: 'light', family: 'elegant', photoColor: 'orange', motifs: ['maple leaf', 'pumpkin', 'acorn'] },
  { keys: ['space', 'galaxy', 'universe', 'planet', 'astronom', 'nasa', 'rocket', 'star', 'cosmos', 'moon', 'mars', 'solar system'], name: 'Deep Space', primary: '#1e1b4b', secondary: '#4c1d95', accent: '#a78bfa', mode: 'dark', family: 'darktech', photoColor: 'black', motifs: ['planet', 'rocket', 'star'] },
  { keys: ['fire', 'volcano', 'lava', 'wildfire', 'flame', 'heat'], name: 'Molten', primary: '#7f1d1d', secondary: '#ea580c', accent: '#fbbf24', mode: 'dark', family: 'fullbleed', photoColor: 'red', motifs: ['flame', 'volcano', 'fire'] },
  { keys: ['sunset', 'sunrise', 'dusk', 'golden hour'], name: 'Golden Hour', primary: '#9d174d', secondary: '#fb923c', accent: '#fde047', mode: 'light', family: 'elegant', photoColor: 'orange', motifs: ['sunset', 'sun', 'cloud'] },
  { keys: ['night', 'dark', 'sleep', 'dream'], name: 'Midnight', primary: '#0f172a', secondary: '#312e81', accent: '#818cf8', mode: 'dark', family: 'darktech', photoColor: 'black', motifs: ['moon', 'star', 'bed'] },
  { keys: ['coffee', 'cafe', 'espresso', 'barista', 'starbucks', 'tim hortons'], name: 'Roasted Coffee', primary: '#3f2a1d', secondary: '#c8a27a', accent: '#d97706', mode: 'light', family: 'elegant', photoColor: 'brown', motifs: ['coffee', 'coffee bean', 'cup'] },
  { keys: ['tea', 'matcha'], name: 'Matcha', primary: '#365314', secondary: '#d9f99d', accent: '#a16207', mode: 'light', family: 'minimal', photoColor: 'green', motifs: ['tea', 'leaf', 'cup'] },
  { keys: ['chocolate', 'cocoa', 'dessert', 'bakery', 'cake', 'baking'], name: 'Cocoa', primary: '#451a03', secondary: '#fcd5ce', accent: '#db2777', mode: 'light', family: 'playful', photoColor: 'brown', motifs: ['cake', 'cookie', 'cupcake'] },
  { keys: ['wine', 'vineyard', 'winery', 'grape'], name: 'Bordeaux', primary: '#4c0519', secondary: '#e7c6cf', accent: '#a16207', mode: 'dark', family: 'elegant', photoColor: 'red', motifs: ['wine', 'grapes', 'glass'] },
  { keys: ['food', 'restaurant', 'cooking', 'recipe', 'cuisine', 'chef', 'nutrition', 'pizza', 'burger', 'fast food', 'mcdonald'], name: 'Fresh Kitchen', primary: '#b91c1c', secondary: '#fde68a', accent: '#16a34a', mode: 'light', family: 'split', photoColor: 'red', motifs: ['chef hat', 'utensils', 'pizza'], generic: true },
  { keys: ['fruit', 'smoothie', 'juice', 'citrus', 'orange'], name: 'Citrus Fresh', primary: '#c2410c', secondary: '#fef08a', accent: '#65a30d', mode: 'light', family: 'playful', photoColor: 'orange', motifs: ['orange', 'apple', 'lemon'] },
  { keys: ['candy', 'ice cream', 'sweet', 'kids', 'children', 'toy', 'birthday', 'party'], name: 'Candy Pop', primary: '#be185d', secondary: '#bae6fd', accent: '#facc15', mode: 'light', family: 'playful', photoColor: 'pink', motifs: ['balloon', 'ice cream', 'star'] },
  { keys: ['christmas', 'holiday', 'xmas', 'santa'], name: 'Holiday', primary: '#14532d', secondary: '#fecaca', accent: '#dc2626', mode: 'light', family: 'playful', photoColor: 'red', motifs: ['christmas tree', 'gift', 'snowflake'] },
  { keys: ['halloween', 'spooky', 'horror', 'ghost'], name: 'Spooky', primary: '#1c1917', secondary: '#7c2d12', accent: '#f97316', mode: 'dark', family: 'fullbleed', photoColor: 'black', motifs: ['pumpkin', 'ghost', 'bat'] },
  { keys: ['valentine', 'love', 'romance', 'wedding', 'relationship'], name: 'Rose Romance', primary: '#9f1239', secondary: '#fecdd3', accent: '#e11d48', mode: 'light', family: 'elegant', photoColor: 'pink', motifs: ['heart', 'rose', 'ring'] },
  { keys: ['finance', 'money', 'bank', 'invest', 'stock', 'economy', 'economic', 'budget', 'accounting', 'tax', 'wealth'], name: 'Capital', primary: '#0b2545', secondary: '#c9e4de', accent: '#16a34a', mode: 'light', family: 'corporate', photoColor: 'green', motifs: ['chart', 'coin', 'bank'] },
  { keys: ['crypto', 'bitcoin', 'blockchain', 'ethereum', 'nft'], name: 'Crypto Neon', primary: '#111827', secondary: '#1f2937', accent: '#f59e0b', mode: 'dark', family: 'darktech', photoColor: 'black', motifs: ['bitcoin', 'blockchain', 'coin'] },
  { keys: ['business', 'company', 'startup', 'entrepreneur', 'management', 'strategy', 'corporate', 'marketing', 'sales', 'brand'], name: 'Executive Navy', primary: '#1e3a8a', secondary: '#dbeafe', accent: '#f59e0b', mode: 'light', family: 'corporate', photoColor: 'blue', motifs: ['briefcase', 'chart', 'target'], generic: true },
  { keys: ['artificial intelligence', ' ai ', 'machine learning', 'robot', 'automation', 'neural', 'chatgpt', 'llm'], name: 'Neural Blue', primary: '#0f172a', secondary: '#1e40af', accent: '#22d3ee', mode: 'dark', family: 'darktech', photoColor: 'blue', motifs: ['robot', 'brain', 'circuit'] },
  { keys: ['technology', 'tech', 'software', 'computer', 'coding', 'programming', 'app', 'internet', 'digital', 'data', 'cyber', 'cloud'], name: 'Digital Indigo', primary: '#1e1b4b', secondary: '#c7d2fe', accent: '#6366f1', mode: 'light', family: 'grid', photoColor: 'blue', motifs: ['code', 'laptop', 'cloud'], generic: true },
  { keys: ['health', 'medical', 'medicine', 'hospital', 'doctor', 'nurse', 'disease', 'vaccine', 'healthcare', 'anatomy'], name: 'Clinical Care', primary: '#0f766e', secondary: '#ccfbf1', accent: '#0284c7', mode: 'light', family: 'minimal', photoColor: 'turquoise', motifs: ['stethoscope', 'heart pulse', 'medical cross'] },
  { keys: ['mental health', 'wellness', 'mindful', 'meditation', 'yoga', 'self care', 'stress'], name: 'Calm Mind', primary: '#5b21b6', secondary: '#ede9fe', accent: '#14b8a6', mode: 'light', family: 'elegant', photoColor: 'violet', motifs: ['lotus', 'brain', 'heart'] },
  { keys: ['fitness', 'gym', 'exercise', 'workout', 'sport', 'athlete', 'running', 'olympic'], name: 'Energy', primary: '#111827', secondary: '#fecaca', accent: '#ef4444', mode: 'light', family: 'editorial', photoColor: 'red', motifs: ['dumbbell', 'running', 'trophy'] },
  { keys: ['soccer', 'football', 'basketball', 'hockey', 'baseball', 'tennis', 'nba', 'nfl', 'fifa'], name: 'Game Day', primary: '#14532d', secondary: '#dcfce7', accent: '#f97316', mode: 'light', family: 'editorial', photoColor: 'green', motifs: ['ball', 'trophy', 'whistle'] },
  { keys: ['music', 'concert', 'band', 'song', 'guitar', 'piano', 'hip hop', 'jazz'], name: 'Stage Lights', primary: '#2e1065', secondary: '#7e22ce', accent: '#f472b6', mode: 'dark', family: 'darktech', photoColor: 'violet', motifs: ['music note', 'guitar', 'headphones'] },
  { keys: ['art', 'painting', 'museum', 'artist', 'design', 'creative', 'drawing', 'gallery'], name: 'Artist Palette', primary: '#1f2937', secondary: '#fde68a', accent: '#e11d48', mode: 'light', family: 'editorial', photoColor: 'yellow', motifs: ['palette', 'brush', 'easel'] },
  { keys: ['film', 'movie', 'cinema', 'hollywood', 'netflix', 'tv show'], name: 'Cinema', primary: '#0c0a09', secondary: '#292524', accent: '#facc15', mode: 'dark', family: 'fullbleed', photoColor: 'black', motifs: ['film', 'clapperboard', 'popcorn'] },
  { keys: ['gaming', 'video game', 'esports', 'minecraft', 'fortnite', 'nintendo', 'playstation'], name: 'Arcade', primary: '#0e0620', secondary: '#4c1d95', accent: '#22c55e', mode: 'dark', family: 'darktech', photoColor: 'violet', motifs: ['gamepad', 'joystick', 'trophy'] },
  { keys: ['history', 'ancient', 'medieval', 'war', 'world war', 'empire', 'civilization', 'revolution'], name: 'Parchment History', primary: '#44403c', secondary: '#f5e6c8', accent: '#9a3412', mode: 'light', family: 'academic', photoColor: 'brown', motifs: ['scroll', 'castle', 'hourglass'], generic: true },
  { keys: ['egypt', 'pyramid', 'pharaoh'], name: 'Pharaoh Gold', primary: '#78350f', secondary: '#fde68a', accent: '#0e7490', mode: 'light', family: 'academic', photoColor: 'yellow', motifs: ['pyramid', 'sun', 'eye'] },
  { keys: ['japan', 'tokyo', 'sakura', 'cherry blossom', 'anime'], name: 'Sakura', primary: '#881337', secondary: '#ffe4e6', accent: '#dc2626', mode: 'light', family: 'minimal', photoColor: 'pink', motifs: ['cherry blossom', 'torii', 'mountain'] },
  { keys: ['canada', 'vancouver', 'toronto', 'british columbia', 'maple'], name: 'True North', primary: '#7f1d1d', secondary: '#fee2e2', accent: '#dc2626', mode: 'light', family: 'corporate', photoColor: 'red', motifs: ['maple leaf', 'mountain', 'pine'] },
  { keys: ['science', 'chemistry', 'physics', 'lab', 'experiment', 'research'], name: 'Laboratory', primary: '#164e63', secondary: '#cffafe', accent: '#8b5cf6', mode: 'light', family: 'grid', photoColor: 'turquoise', motifs: ['flask', 'atom', 'microscope'], generic: true },
  { keys: ['biology', 'cell', 'dna', 'genetic', 'evolution'], name: 'Bio Helix', primary: '#134e4a', secondary: '#d1fae5', accent: '#ec4899', mode: 'light', family: 'grid', photoColor: 'green', motifs: ['dna', 'microscope', 'cell'] },
  { keys: ['animal', 'wildlife', 'zoo', 'safari', 'pets', 'dog', 'cat', 'bird'], name: 'Wildlife', primary: '#3f3f1d', secondary: '#ecdcb0', accent: '#ea580c', mode: 'light', family: 'split', photoColor: 'brown', motifs: ['paw', 'bird', 'leaf'] },
  { keys: ['bee', 'honey', 'pollinat'], name: 'Honeycomb', primary: '#422006', secondary: '#fef3c7', accent: '#eab308', mode: 'light', family: 'playful', photoColor: 'yellow', motifs: ['bee', 'honey', 'flower'] },
  { keys: ['education', 'school', 'student', 'university', 'learning', 'teacher', 'classroom', 'college'], name: 'Campus', primary: '#1e3a8a', secondary: '#fef3c7', accent: '#f59e0b', mode: 'light', family: 'academic', photoColor: 'yellow', motifs: ['graduation cap', 'book', 'pencil'], generic: true },
  { keys: ['law', 'justice', 'court', 'legal', 'government', 'politic', 'election', 'democracy'], name: 'Justice', primary: '#1f2937', secondary: '#e5e7eb', accent: '#b45309', mode: 'light', family: 'academic', photoColor: 'gray', motifs: ['scale', 'gavel', 'building columns'] },
  { keys: ['city', 'urban', 'architecture', 'building', 'real estate', 'housing', 'construction'], name: 'Urban Steel', primary: '#27272a', secondary: '#d4d4d8', accent: '#f97316', mode: 'light', family: 'grid', photoColor: 'gray', motifs: ['city', 'building', 'crane'] },
  { keys: ['travel', 'tourism', 'flight', 'airline', 'aviation', 'airport', 'trip'], name: 'Wanderlust', primary: '#075985', secondary: '#fde68a', accent: '#f97316', mode: 'light', family: 'fullbleed', photoColor: 'blue', motifs: ['airplane', 'globe', 'suitcase'] },
  { keys: ['car', 'automotive', 'electric vehicle', 'tesla', 'transport', 'traffic'], name: 'Motorsport', primary: '#18181b', secondary: '#e4e4e7', accent: '#dc2626', mode: 'dark', family: 'editorial', photoColor: 'black', motifs: ['car', 'battery', 'road'] },
  { keys: ['energy', 'solar', 'wind power', 'renewable', 'electric', 'battery', 'oil', 'gas'], name: 'Solar Power', primary: '#713f12', secondary: '#fef9c3', accent: '#0ea5e9', mode: 'light', family: 'corporate', photoColor: 'yellow', motifs: ['solar panel', 'lightning', 'wind turbine'] },
  { keys: ['fashion', 'clothing', 'style', 'beauty', 'makeup', 'cosmetic', 'luxury'], name: 'Couture', primary: '#18181b', secondary: '#f5e1da', accent: '#b45309', mode: 'light', family: 'editorial', photoColor: 'pink', motifs: ['dress', 'shopping bag', 'diamond'] },
  { keys: ['jewel', 'jewelry', 'diamond', 'premium', 'royal', 'luxury brand'], name: 'Black & Gold', primary: '#0c0a09', secondary: '#292524', accent: '#d4a017', mode: 'dark', family: 'elegant', photoColor: 'yellow', motifs: ['crown', 'diamond', 'star'] },
  { keys: ['water bottle', 'thermal', 'insulated', 'hydration'], name: 'Hydro Steel', primary: '#0c4a6e', secondary: '#e0f2fe', accent: '#f97316', mode: 'light', family: 'split', photoColor: 'blue', motifs: ['water bottle', 'thermometer', 'water drop'] },
  { keys: ['operations', 'supply chain', 'logistics', 'manufactur', 'factory', 'warehouse', 'shipping'], name: 'Logistics', primary: '#1e293b', secondary: '#e2e8f0', accent: '#f59e0b', mode: 'light', family: 'corporate', photoColor: 'gray', motifs: ['truck', 'package', 'factory'] },
];

// Colour words the user may type, mapped to hex
const COLOR_WORDS: Record<string, string> = {
  red: '#dc2626', crimson: '#b91c1c', maroon: '#7f1d1d', burgundy: '#7f1d3a', orange: '#ea580c', peach: '#fdba74', coral: '#f97362',
  yellow: '#eab308', gold: '#ca8a04', golden: '#ca8a04', beige: '#e7d8bd', cream: '#f5efe0', brown: '#78350f', tan: '#c8a27a',
  green: '#16a34a', 'dark green': '#14532d', lime: '#65a30d', olive: '#4d5b1c', mint: '#6ee7b7', sage: '#87a96b', emerald: '#059669', teal: '#0d9488',
  turquoise: '#14b8a6', cyan: '#06b6d4', aqua: '#22d3ee', blue: '#2563eb', 'light blue': '#7dd3fc', 'dark blue': '#1e3a8a', navy: '#1e3a5f', 'sky blue': '#38bdf8', royal: '#4338ca',
  indigo: '#4f46e5', purple: '#7c3aed', violet: '#8b5cf6', lavender: '#c4b5fd', lilac: '#c8a2c8', magenta: '#c026d3', pink: '#ec4899', 'hot pink': '#db2777', 'baby pink': '#f9c5d1', rose: '#e11d48',
  black: '#111111', white: '#ffffff', gray: '#6b7280', grey: '#6b7280', silver: '#a8a9ad', charcoal: '#36454f',
};

/** Colours the user explicitly asked for, in the order they appear. */
export function detectColorWords(prompt: string): string[] {
  const text = ` ${prompt.toLowerCase()} `;
  const found: { at: number; hex: string }[] = [];
  const names = Object.keys(COLOR_WORDS).sort((a, b) => b.length - a.length);
  const taken: [number, number][] = [];
  for (const name of names) {
    const re = new RegExp(`[^a-z]${name.replace(' ', '\\s+')}(?:ish)?[^a-z]`, 'g');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const s = m.index,
        e = s + m[0].length;
      if (taken.some(([a, b]) => s < b && e > a)) continue;
      taken.push([s, e]);
      found.push({ at: s, hex: COLOR_WORDS[name] });
    }
  }
  // Only count colour words that look like design instructions (avoid "Red Bull", "Green Day"... best effort)
  const asksForColor = /\b(colou?rs?|theme|palette|shades?|tones?|hues?|background|accent|scheme|in\s+(?:\w+\s+)?(?:and\s+\w+\s+)?(?:colou?rs?)?)\b/i.test(prompt);
  return asksForColor ? found.sort((a, b) => a.at - b.at).map((f) => f.hex) : [];
}

export function matchTopicPalette(text: string): TopicPalette | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ')} `;
  let best: { p: TopicPalette; score: number } | null = null;
  for (const p of TOPIC_PALETTES) {
    let score = 0;
    for (const k of p.keys) {
      const idx = t.indexOf(k.startsWith(' ') ? k : ` ${k}`);
      if (idx >= 0) score += k.length + (idx < 60 ? 3 : 0); // longer + earlier matches win
    }
    if (p.generic) score *= 0.4; // "business", "history"... lose to specific subjects
    if (score > 0 && (!best || score > best.score)) best = { p, score };
  }
  return best ? best.p : null;
}

// ------------------------------------------------------------------ palette builder
export interface ArtDirection {
  paletteName?: string;
  mode?: 'light' | 'dark';
  primary?: string;
  secondary?: string;
  accent?: string;
  background?: string;
  layoutStyle?: string;
  headingFont?: string;
  bodyFont?: string;
  photoColor?: string;
  motifs?: string[];
}

const PEXELS_COLORS = ['red', 'orange', 'yellow', 'green', 'turquoise', 'blue', 'violet', 'pink', 'brown', 'black', 'gray', 'white'];

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'topic';
}

/** Turn an art direction (from Gemini, the database, or user colours) into a readable theme. */
export function buildTopicTheme(dir: ArtDirection, topic: string, motifIcons: string[] = []): { theme: ThemeConfig; photoColor: string | null } {
  const ref = matchTopicPalette(topic);
  const primary = validHex(dir.primary) || ref?.primary || '#1e3a8a';
  const secondary = validHex(dir.secondary) || ref?.secondary || mix(primary, '#ffffff', 0.7);
  let accent = validHex(dir.accent) || ref?.accent || '#f59e0b';
  const mode: 'light' | 'dark' = dir.mode === 'dark' || dir.mode === 'light' ? dir.mode : ref?.mode || 'light';

  let bg: string, bg2: string, surface: string, text: string;
  const requestedBg = validHex(dir.background);
  if (mode === 'dark') {
    bg = requestedBg && luminance(requestedBg) < 0.08 ? requestedBg : mix(primary, '#05070a', luminance(primary) < 0.05 ? 0.35 : 0.7);
    bg2 = mix(bg, secondary, 0.22);
    surface = mix(bg, '#ffffff', 0.07);
    text = ensureContrast(mix(secondary, '#ffffff', 0.85), bg, 10);
  } else {
    bg = requestedBg && luminance(requestedBg) > 0.6 ? requestedBg : mix(primary, '#ffffff', 0.94);
    bg2 = mix(secondary, '#ffffff', 0.55);
    if (contrast(bg2, bg) < 1.05) bg2 = mix(primary, '#ffffff', 0.8);
    surface = mix(bg, '#ffffff', 0.75);
    text = ensureContrast(mix(primary, '#0a0a0a', 0.55), bg, 9);
  }
  accent = ensureContrast(accent, bg, 3);
  const muted = ensureContrast(mix(text, bg, 0.38), bg, 4.6);

  const family = THEME_FAMILIES.some((f) => f.id === dir.layoutStyle) ? (dir.layoutStyle as string) : ref?.family || (mode === 'dark' ? 'darktech' : 'split');
  const name = (dir.paletteName || ref?.name || `${topic} Palette`).slice(0, 40);
  const headingFont = AVAILABLE_FONTS.heading.find((f) => dir.headingFont && f.toLowerCase().includes(dir.headingFont.toLowerCase().replace(/['"]/g, '').split(',')[0].trim()));
  const bodyFont = AVAILABLE_FONTS.body.find((f) => dir.bodyFont && f.toLowerCase().includes(dir.bodyFont.toLowerCase().replace(/['"]/g, '').split(',')[0].trim()));

  const theme = buildCustomTheme(
    family,
    { id: `auto-${slug(name)}-${Date.now().toString(36)}`, name, bg, bg2, surface, text, muted, accent },
    { headingFont, bodyFont, motifIcons, topic }
  );
  const photoColor = dir.photoColor && PEXELS_COLORS.includes(dir.photoColor) ? dir.photoColor : ref?.photoColor || null;
  return { theme, photoColor };
}

/** Prompt snippet asking Gemini to art-direct the deck. */
export function artDirectionPrompt(userPrompt: string, topicHint: string, userColors: string[]): string {
  const ref = matchTopicPalette(`${topicHint} ${userPrompt}`);
  return `You are the art director for a presentation. Design a colour theme that clearly matches the TOPIC so the audience feels it instantly
(e.g. ocean -> deep blues, teal and seafoam; forest -> greens and bark browns; coffee -> roasted browns and cream; space -> near-black, violet and starlight).
${userColors.length ? `The user explicitly asked for these colours, so they MUST be the primary/accent colours: ${userColors.join(', ')}.\n` : ''}${
    ref ? `Reference colours for this kind of topic from our colour database: primary ${ref.primary}, secondary ${ref.secondary}, accent ${ref.accent} (${ref.mode} mode). Improve on them if the topic suggests something more specific.\n` : ''
  }
USER REQUEST: """${userPrompt}"""

Choose:
- "mode": "light" or "dark" (dark for night/space/tech/cinema/luxury topics, light for most others)
- "primary", "secondary", "accent", "background": hex colours (#rrggbb) that evoke the topic. Accent must stand out.
- "layoutStyle": one of ${THEME_FAMILIES.map((f) => `"${f.id}" (${f.description})`).join(', ')}
- "headingFont": one of ${AVAILABLE_FONTS.heading.map((f) => f.split(',')[0].replace(/'/g, '')).join(', ')}
- "bodyFont": one of ${AVAILABLE_FONTS.body.map((f) => f.split(',')[0].replace(/'/g, '')).join(', ')}
- "photoColor": the dominant colour photos should have, one of ${PEXELS_COLORS.join(', ')}
- "motifs": 3 simple icon search words that symbolise the topic (e.g. ocean -> "wave", "fish", "anchor")
- "paletteName": 2-3 word evocative name`;
}
