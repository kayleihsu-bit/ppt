// 100-theme library: 10 layout families x 10 colour palettes.
// Pure TypeScript (no React) so it can be shared by the browser and server.ts.
import type { ThemeConfig, SlideLayout } from '../types/presentation';

export type CardStyle = 'glass' | 'solid' | 'outline' | 'flat' | 'shadow';
export type DecorStyle =
  | 'none'
  | 'top-bar'
  | 'underline'
  | 'side-stripe'
  | 'frame'
  | 'grid'
  | 'glow-dots'
  | 'top-rule'
  | 'circles'
  | 'corner-blob';

export interface ThemeFamily {
  id: string;
  name: string;
  description: string;
  headingFont: string;
  bodyFont: string;
  radius: string; // inner card radius
  frameRadius: string; // outer slide radius
  cardStyle: CardStyle;
  decor: DecorStyle;
  titleCase: 'none' | 'upper';
  headingWeight: number;
  gradient: 'flat' | 'linear' | 'radial' | 'diagonal';
  layoutSequence: SlideLayout[];
}

// [id, name, bg, bg2, surface, text, muted, accent]
type PaletteRow = [string, string, string, string, string, string, string, string];

export const THEME_FAMILIES: ThemeFamily[] = [
  {
    id: 'minimal',
    name: 'Minimal Clean',
    description: 'Lots of white space, flat cards, quiet type.',
    headingFont: "'Inter', sans-serif",
    bodyFont: "'Inter', sans-serif",
    radius: '0.75rem',
    frameRadius: '1rem',
    cardStyle: 'flat',
    decor: 'none',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'flat',
    layoutSequence: ['hero-split', 'three-pillars', 'chart-metric', 'editorial-split', 'timeline-milestone', 'quote-spotlight'],
  },
  {
    id: 'corporate',
    name: 'Corporate Pro',
    description: 'Boardroom-ready: accent header bar, crisp solid cards.',
    headingFont: "'Montserrat', sans-serif",
    bodyFont: "'IBM Plex Sans', sans-serif",
    radius: '0.375rem',
    frameRadius: '0.5rem',
    cardStyle: 'solid',
    decor: 'top-bar',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'linear',
    layoutSequence: ['hero-full', 'three-pillars', 'chart-metric', 'timeline-milestone', 'editorial-split', 'quote-spotlight'],
  },
  {
    id: 'editorial',
    name: 'Bold Editorial',
    description: 'Magazine look: big serif headlines, sharp corners, outlines.',
    headingFont: "'DM Serif Display', serif",
    bodyFont: "'Inter', sans-serif",
    radius: '0',
    frameRadius: '0',
    cardStyle: 'outline',
    decor: 'underline',
    titleCase: 'none',
    headingWeight: 400,
    gradient: 'flat',
    layoutSequence: ['hero-full', 'editorial-split', 'quote-spotlight', 'three-pillars', 'chart-metric', 'showcase-fullscreen'],
  },
  {
    id: 'split',
    name: 'Split Photo',
    description: 'Text on one side, big photo on the other. Side colour stripe.',
    headingFont: "'Poppins', sans-serif",
    bodyFont: "'Poppins', sans-serif",
    radius: '1rem',
    frameRadius: '1.25rem',
    cardStyle: 'shadow',
    decor: 'side-stripe',
    titleCase: 'none',
    headingWeight: 600,
    gradient: 'linear',
    layoutSequence: ['hero-split', 'editorial-split', 'chart-metric', 'hero-split', 'three-pillars', 'quote-spotlight'],
  },
  {
    id: 'fullbleed',
    name: 'Full-Bleed Photo',
    description: 'Cinematic full-screen photos with framed, all-caps titles.',
    headingFont: "'Bebas Neue', sans-serif",
    bodyFont: "'Lato', sans-serif",
    radius: '0.5rem',
    frameRadius: '0.75rem',
    cardStyle: 'glass',
    decor: 'frame',
    titleCase: 'upper',
    headingWeight: 400,
    gradient: 'radial',
    layoutSequence: ['hero-full', 'showcase-fullscreen', 'editorial-split', 'chart-metric', 'hero-full', 'quote-spotlight'],
  },
  {
    id: 'grid',
    name: 'Grid & Cards',
    description: 'Structured card grids on a subtle graph-paper background.',
    headingFont: "'Space Grotesk', sans-serif",
    bodyFont: "'Space Grotesk', sans-serif",
    radius: '0.75rem',
    frameRadius: '1rem',
    cardStyle: 'outline',
    decor: 'grid',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'flat',
    layoutSequence: ['three-pillars', 'chart-metric', 'timeline-milestone', 'hero-split', 'three-pillars', 'quote-spotlight'],
  },
  {
    id: 'darktech',
    name: 'Dark Tech',
    description: 'Dark backgrounds, neon accents, glowing dot pattern.',
    headingFont: "'Space Grotesk', sans-serif",
    bodyFont: "'Inter', sans-serif",
    radius: '0.75rem',
    frameRadius: '1rem',
    cardStyle: 'glass',
    decor: 'glow-dots',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'radial',
    layoutSequence: ['hero-full', 'chart-metric', 'three-pillars', 'timeline-milestone', 'editorial-split', 'showcase-fullscreen'],
  },
  {
    id: 'academic',
    name: 'Academic',
    description: 'Classic serif headings and thin rules. Great for class presentations.',
    headingFont: "'Merriweather', serif",
    bodyFont: "'Source Sans 3', sans-serif",
    radius: '0.25rem',
    frameRadius: '0.25rem',
    cardStyle: 'outline',
    decor: 'top-rule',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'flat',
    layoutSequence: ['hero-split', 'three-pillars', 'chart-metric', 'timeline-milestone', 'editorial-split', 'quote-spotlight'],
  },
  {
    id: 'playful',
    name: 'Playful Pop',
    description: 'Rounded shapes, bright colours, friendly type.',
    headingFont: "'Nunito', sans-serif",
    bodyFont: "'Nunito', sans-serif",
    radius: '1.5rem',
    frameRadius: '2rem',
    cardStyle: 'shadow',
    decor: 'circles',
    titleCase: 'none',
    headingWeight: 800,
    gradient: 'diagonal',
    layoutSequence: ['hero-split', 'three-pillars', 'quote-spotlight', 'chart-metric', 'timeline-milestone', 'editorial-split'],
  },
  {
    id: 'elegant',
    name: 'Elegant Serif',
    description: 'Soft luxury: refined serif type, glass cards, gentle glow.',
    headingFont: "'Playfair Display', serif",
    bodyFont: "'Lora', serif",
    radius: '1rem',
    frameRadius: '1.5rem',
    cardStyle: 'glass',
    decor: 'corner-blob',
    titleCase: 'none',
    headingWeight: 700,
    gradient: 'radial',
    layoutSequence: ['hero-full', 'editorial-split', 'quote-spotlight', 'three-pillars', 'timeline-milestone', 'chart-metric'],
  },
];

const PALETTES: Record<string, PaletteRow[]> = {
  minimal: [
    ['snow', 'Snow', '#ffffff', '#f6f7f9', '#ffffff', '#111827', '#6b7280', '#2563eb'],
    ['paper', 'Paper', '#faf9f6', '#f1efe9', '#ffffff', '#1c1917', '#78716c', '#ea580c'],
    ['mist', 'Mist', '#f8fafc', '#e2e8f0', '#ffffff', '#0f172a', '#64748b', '#0891b2'],
    ['mint', 'Mint', '#f6fbf8', '#e3f2ea', '#ffffff', '#132a1f', '#5b7266', '#059669'],
    ['petal', 'Petal', '#fdf7f7', '#f6e6e6', '#ffffff', '#2a1a1c', '#7d6466', '#db2777'],
    ['sand', 'Sand', '#fbf8f3', '#efe6d6', '#ffffff', '#2b2418', '#7a6d58', '#b45309'],
    ['lilac', 'Lilac', '#faf8fd', '#ece6f7', '#ffffff', '#1f1830', '#6d6482', '#7c3aed'],
    ['graphite', 'Graphite', '#f4f4f5', '#e4e4e7', '#ffffff', '#18181b', '#71717a', '#18181b'],
    ['sky', 'Sky', '#f5fbff', '#dff0fb', '#ffffff', '#0c2a3f', '#557086', '#0284c7'],
    ['lemon', 'Lemon', '#fffdf2', '#fbf3c9', '#ffffff', '#26220c', '#736b45', '#ca8a04'],
  ],
  corporate: [
    ['navy', 'Navy', '#f5f7fb', '#e6ebf4', '#ffffff', '#0b1f3a', '#55627a', '#1d4ed8'],
    ['slate', 'Slate', '#f8fafc', '#e2e8f0', '#ffffff', '#1e293b', '#64748b', '#0f766e'],
    ['crimson', 'Crimson', '#fbf9f9', '#efe7e7', '#ffffff', '#1f1416', '#6e5b5e', '#b91c1c'],
    ['forest', 'Forest', '#f6f9f7', '#e2ece5', '#ffffff', '#0f2a1d', '#56695e', '#166534'],
    ['steel', 'Steel', '#f3f5f7', '#dde3e9', '#ffffff', '#17212b', '#5e6b77', '#475569'],
    ['royal', 'Royal', '#f7f6fd', '#e8e5f8', '#ffffff', '#1a1442', '#635e85', '#4338ca'],
    ['teal', 'Teal', '#f3fafa', '#d9efef', '#ffffff', '#0d2c2c', '#517171', '#0d9488'],
    ['amber', 'Amber', '#fcfaf5', '#f2ead8', '#ffffff', '#2a2112', '#776a52', '#d97706'],
    ['charcoal', 'Charcoal', '#f5f5f4', '#e7e5e4', '#ffffff', '#1c1917', '#78716c', '#0c4a6e'],
    ['ocean', 'Ocean', '#f2f8fc', '#d6e9f5', '#ffffff', '#082f49', '#4f6b80', '#0369a1'],
  ],
  editorial: [
    ['ink', 'Ink & Red', '#ffffff', '#f2f2f2', '#ffffff', '#0a0a0a', '#525252', '#dc2626'],
    ['newsprint', 'Newsprint', '#f4f1ea', '#e6e0d2', '#fbfaf6', '#1a1a1a', '#5c5850', '#1a1a1a'],
    ['noir', 'Noir', '#0b0b0c', '#1a1a1d', '#17171a', '#f5f5f5', '#a3a3a3', '#facc15'],
    ['vogue', 'Vogue', '#fdf6f0', '#f3e3d6', '#ffffff', '#111111', '#6b5d55', '#be123c'],
    ['cobalt', 'Cobalt', '#f7f8fc', '#e3e7f5', '#ffffff', '#0b1026', '#5a6077', '#1e40af'],
    ['tangerine', 'Tangerine', '#fffaf5', '#ffe8d6', '#ffffff', '#1c120a', '#7c6655', '#ea580c'],
    ['emerald-ink', 'Emerald Ink', '#06231a', '#0b3a2b', '#0d3326', '#ecfdf5', '#9fc7b6', '#34d399'],
    ['tabloid', 'Tabloid', '#fefce8', '#fef9c3', '#ffffff', '#18181b', '#57534e', '#18181b'],
    ['burgundy', 'Burgundy', '#2a0d14', '#40131f', '#3a1420', '#fdf2f4', '#d9aab5', '#fda4af'],
    ['mono', 'Monochrome', '#fafafa', '#e5e5e5', '#ffffff', '#171717', '#737373', '#525252'],
  ],
  split: [
    ['coral', 'Coral', '#fff7f5', '#ffe4dc', '#ffffff', '#2a1410', '#7a5d55', '#f97316'],
    ['lagoon', 'Lagoon', '#f2fbfb', '#d4f1f1', '#ffffff', '#0a2e30', '#4d7375', '#0e7490'],
    ['orchid', 'Orchid', '#fcf6fd', '#f3dff7', '#ffffff', '#2b1233', '#7b5f85', '#a21caf'],
    ['olive', 'Olive', '#f9faf3', '#e9eccf', '#ffffff', '#23260f', '#6c6f52', '#65a30d'],
    ['denim', 'Denim', '#f4f7fb', '#dbe5f1', '#ffffff', '#14233a', '#5a6a80', '#3b5b8c'],
    ['peach', 'Peach', '#fff8f2', '#ffe6d1', '#ffffff', '#2b1d12', '#80695a', '#fb923c'],
    ['berry', 'Berry', '#fdf5f8', '#f8dce7', '#ffffff', '#2e0f1d', '#80596a', '#be185d'],
    ['meadow', 'Meadow', '#f6f8f4', '#e1e8db', '#ffffff', '#1e2a1a', '#65705f', '#4d7c0f'],
    ['dusk', 'Dusk', '#1b1830', '#2a2550', '#25213f', '#f1efff', '#b3aedb', '#a78bfa'],
    ['cocoa', 'Cocoa', '#faf6f2', '#ece0d4', '#ffffff', '#2a1d14', '#7a6656', '#92400e'],
  ],
  fullbleed: [
    ['midnight', 'Midnight', '#0a0f1f', '#152040', '#111a33', '#f1f5ff', '#a5b0cc', '#60a5fa'],
    ['obsidian', 'Obsidian', '#0c0c0c', '#1f1f1f', '#171717', '#fafafa', '#a3a3a3', '#f97316'],
    ['aurora', 'Aurora', '#071a1f', '#0f3640', '#0d2c33', '#ecfeff', '#99c5cc', '#2dd4bf'],
    ['ember', 'Ember', '#1a0c08', '#3a1810', '#2c130d', '#fff4ed', '#d6aa97', '#fb923c'],
    ['velvet', 'Velvet', '#1c0a1e', '#3b1340', '#2e1033', '#fdf4ff', '#cfa8d4', '#e879f9'],
    ['glacier', 'Glacier', '#eef6fb', '#cfe4f2', '#ffffff', '#0b2233', '#4d6880', '#0284c7'],
    ['desert', 'Desert', '#faf3e8', '#ecd8b8', '#fffaf2', '#2e2010', '#7d6545', '#c2410c'],
    ['forest-night', 'Forest Night', '#08160f', '#123222', '#0f281b', '#f0fdf4', '#a3c9b2', '#4ade80'],
    ['crimson-night', 'Crimson Night', '#170708', '#3a0d12', '#2a0b0e', '#fff1f2', '#d6a1a7', '#f43f5e'],
    ['gold', 'Black Gold', '#121008', '#2b2510', '#1f1b0d', '#fefce8', '#cfc49a', '#eab308'],
  ],
  grid: [
    ['blueprint', 'Blueprint', '#0b2545', '#13315c', '#123059', '#eef4ff', '#a8bddb', '#7dd3fc'],
    ['graph-paper', 'Graph Paper', '#fbfcfd', '#eef2f6', '#ffffff', '#111827', '#6b7280', '#2563eb'],
    ['lime', 'Lime', '#fbfdf5', '#eef7d9', '#ffffff', '#1a2410', '#66704f', '#65a30d'],
    ['coral-grid', 'Coral Grid', '#fffaf8', '#fde7e1', '#ffffff', '#2a1612', '#7a5f58', '#e11d48'],
    ['violet', 'Violet', '#faf9ff', '#ebe7ff', '#ffffff', '#1e1747', '#6a6390', '#6d28d9'],
    ['aqua', 'Aqua', '#f4fdfd', '#d8f6f5', '#ffffff', '#0b2b2b', '#4f7473', '#0891b2'],
    ['sunflower', 'Sunflower', '#fffdf3', '#fdf2c4', '#ffffff', '#2a240b', '#7a7046', '#d97706'],
    ['concrete', 'Concrete', '#f5f5f4', '#e7e5e4', '#fafaf9', '#1c1917', '#78716c', '#57534e'],
    ['carbon', 'Carbon', '#141414', '#222222', '#1c1c1c', '#f5f5f5', '#a3a3a3', '#22c55e'],
    ['rose-quartz', 'Rose Quartz', '#fff7f8', '#fde2e7', '#ffffff', '#2b1219', '#7d5e66', '#db2777'],
  ],
  darktech: [
    ['neon-cyan', 'Neon Cyan', '#05080f', '#0c1830', '#0b1324', '#e6f7ff', '#8ea6c0', '#22d3ee'],
    ['matrix', 'Matrix', '#030a05', '#0a1f0f', '#08170c', '#e7ffe9', '#86b08d', '#22c55e'],
    ['synthwave', 'Synthwave', '#0e0620', '#2a0f4a', '#1c0a36', '#fbeaff', '#b9a1d6', '#f472b6'],
    ['cyberlime', 'Cyber Lime', '#0a0a0a', '#1a1f0a', '#141414', '#f7fee7', '#a3a98f', '#a3e635'],
    ['deep-space', 'Deep Space', '#020617', '#0f172a', '#0b1224', '#e2e8f0', '#94a3b8', '#818cf8'],
    ['plasma', 'Plasma', '#0f0514', '#28103a', '#1c0a29', '#faf5ff', '#b9a5c9', '#c084fc'],
    ['terminal', 'Terminal Amber', '#0c0a05', '#1f1a0a', '#17130a', '#fff7e0', '#c2b48a', '#f59e0b'],
    ['ice', 'Ice', '#06121a', '#0e2a3a', '#0b1f2b', '#e0f7ff', '#93b6c6', '#38bdf8'],
    ['ruby', 'Ruby', '#10060a', '#2b0d18', '#1f0a12', '#ffe4ec', '#c99aa9', '#fb7185'],
    ['titanium', 'Titanium', '#111315', '#23272b', '#1a1d20', '#f1f3f5', '#9aa3ab', '#e5e7eb'],
  ],
  academic: [
    ['oxford', 'Oxford', '#fbfaf7', '#ece8de', '#ffffff', '#14213d', '#5d6375', '#14213d'],
    ['harvard', 'Crimson Hall', '#fbf8f8', '#efe4e4', '#ffffff', '#2b0e10', '#6f5a5c', '#a51c30'],
    ['ivy', 'Ivy', '#f8faf6', '#e4ebde', '#ffffff', '#14261a', '#5d6b60', '#2f6b3a'],
    ['parchment', 'Parchment', '#fbf6ea', '#efe2c4', '#fffbf2', '#2d2416', '#776a52', '#8b5a2b'],
    ['chalkboard', 'Chalkboard', '#1f2a24', '#2c3b33', '#27352e', '#f3f7f4', '#b2c2b8', '#fde68a'],
    ['sapphire', 'Sapphire', '#f7f9fc', '#e1e8f3', '#ffffff', '#0f1f3d', '#566179', '#1e3a8a'],
    ['maroon', 'Maroon', '#fbf8f7', '#ecdfdc', '#ffffff', '#2a1210', '#6f5954', '#7f1d1d'],
    ['scholar', 'Slate Scholar', '#f6f7f8', '#e2e5e9', '#ffffff', '#1f2933', '#616e7c', '#334e68'],
    ['heritage', 'Heritage Green', '#f7f8f3', '#e5e8d6', '#ffffff', '#1f2416', '#686d55', '#3f6212'],
    ['plum', 'Plum', '#faf7fa', '#ece2ec', '#ffffff', '#2a1529', '#705c6f', '#6b21a8'],
  ],
  playful: [
    ['bubblegum', 'Bubblegum', '#fff5fb', '#ffd6ec', '#ffffff', '#3a0f2a', '#8a5d78', '#ec4899'],
    ['sunshine', 'Sunshine', '#fffbe8', '#ffef9e', '#ffffff', '#2f2606', '#7a6b2e', '#f59e0b'],
    ['grape-soda', 'Grape Soda', '#f8f4ff', '#e2d4ff', '#ffffff', '#251245', '#6d5b8f', '#8b5cf6'],
    ['mint-chip', 'Mint Chip', '#f2fff8', '#c9f7df', '#ffffff', '#0b3321', '#4f7a64', '#10b981'],
    ['tropical', 'Tropical', '#f0fdfa', '#b9f4e8', '#ffffff', '#073b33', '#4b7a72', '#f97316'],
    ['cotton-candy', 'Cotton Candy', '#fdf4ff', '#e0e7ff', '#ffffff', '#2a1640', '#6d6390', '#d946ef'],
    ['citrus', 'Citrus', '#fffbeb', '#fed7aa', '#ffffff', '#2d1a05', '#7c5f3e', '#ea580c'],
    ['ocean-pop', 'Ocean Pop', '#eff8ff', '#bfe3ff', '#ffffff', '#082c4a', '#4b6a85', '#2563eb'],
    ['watermelon', 'Watermelon', '#fff5f5', '#ffd1d6', '#ffffff', '#3a0b12', '#875a60', '#16a34a'],
    ['crayon', 'Crayon Night', '#1e1b4b', '#312e81', '#2b2773', '#fefce8', '#c7c2f0', '#facc15'],
  ],
  elegant: [
    // The first four keep the original VividDeck theme ids so saved decks still work.
    ['cashmere', 'Warm Cashmere', '#fdfbf7', '#ece5d8', '#ffffff', '#292524', '#78716c', '#d97706'],
    ['sage', 'Eucalyptus Sage', '#fbfdfc', '#e0ece4', '#ffffff', '#1f2937', '#5f6f66', '#059669'],
    ['blush', 'Petal Rose', '#fffbfb', '#fce7e7', '#ffffff', '#33272b', '#7d6468', '#e11d48'],
    ['lavender', 'Morning Lilac', '#fcfbfe', '#eae2f3', '#ffffff', '#2c2538', '#6f6680', '#7c3aed'],
    ['champagne', 'Champagne', '#fbf7ef', '#efe3cc', '#fffdf8', '#2e2516', '#7b6c52', '#b08d57'],
    ['pearl', 'Pearl', '#fafafa', '#ececec', '#ffffff', '#2d2d2d', '#7a7a7a', '#9a8c7a'],
    ['marble', 'Black Marble', '#1c1b1a', '#2d2b29', '#262422', '#f5f1ea', '#b7ae9f', '#d4b483'],
    ['rosewood', 'Rosewood', '#fbf5f3', '#ecd9d3', '#ffffff', '#3a1f1a', '#806660', '#9f4a3c'],
    ['emerald-velvet', 'Emerald Velvet', '#0d2420', '#16382f', '#123029', '#f1f8f5', '#a9c4ba', '#d4b06a'],
    ['sapphire-night', 'Sapphire Night', '#0e1530', '#1b2550', '#161f42', '#eef1ff', '#a9b2d6', '#c9a96e'],
  ],
};

// ---------- colour helpers ----------
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const c = [r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t];
  return '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
}

/** A set of distinct, theme-coloured series colours for charts. */
export function chartColors(accent: string, text: string, bg: string, n: number): string[] {
  // Accent first, then shades of the theme's own text colour (e.g. navy for ocean), then soft accent tints
  const base = [accent, mixHex(text, bg, 0.2), mixHex(text, bg, 0.5), mixHex(accent, bg, 0.45), mixHex(text, bg, 0.72), mixHex(accent, text, 0.45), mixHex(accent, bg, 0.7), mixHex(text, bg, 0.35)];
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function buildGradient(kind: ThemeFamily['gradient'], bg: string, bg2: string): string {
  switch (kind) {
    case 'flat':
      return bg;
    case 'linear':
      return `linear-gradient(180deg, ${bg} 0%, ${bg2} 100%)`;
    case 'diagonal':
      return `linear-gradient(135deg, ${bg} 0%, ${bg2} 100%)`;
    case 'radial':
    default:
      return `radial-gradient(ellipse at 60% 40%, ${bg} 0%, ${bg} 35%, ${bg2} 100%)`;
  }
}

export interface CustomPalette {
  id: string;
  name: string;
  bg: string;
  bg2: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
}

/** Build a full theme from any palette + layout family (used for topic-matched "Auto" themes). */
export function buildCustomTheme(
  familyId: string,
  p: CustomPalette,
  extras: { headingFont?: string; bodyFont?: string; motifIcons?: string[]; topic?: string } = {}
): ThemeConfig {
  const family = THEME_FAMILIES.find((f) => f.id === familyId) || THEME_FAMILIES[0];
  const t = buildTheme(family, [p.id, p.name, p.bg, p.bg2, p.surface, p.text, p.muted, p.accent], 99);
  return {
    ...t,
    id: p.id,
    name: `${p.name} (matched to your topic)`,
    paletteName: p.name,
    familyName: family.name,
    headingFont: extras.headingFont || t.headingFont,
    bodyFont: extras.bodyFont || t.bodyFont,
    motifIcons: extras.motifIcons || [],
    isCustom: true,
    topic: extras.topic,
  };
}

function buildTheme(family: ThemeFamily, row: PaletteRow, index: number): ThemeConfig {
  const [paletteId, paletteName, bg, bg2, surface, text, muted, accent] = row;
  const isDark = luminance(bg) < 0.2;
  const surfaceBg =
    family.cardStyle === 'glass' ? rgba(surface, isDark ? 0.72 : 0.8) : family.cardStyle === 'flat' ? bg2 : surface;
  const cardBorder =
    family.cardStyle === 'outline'
      ? rgba(accent, isDark ? 0.45 : 0.35)
      : isDark
        ? 'rgba(255, 255, 255, 0.12)'
        : rgba(text, 0.1);
  // Text colour to put on top of the accent colour (buttons, chips)
  const onAccent = luminance(accent) > 0.45 ? '#111111' : '#ffffff';
  // Legacy ids for the original four themes
  const id = family.id === 'elegant' && index < 4 ? paletteId : `${family.id}-${paletteId}`;

  return {
    id,
    name: `${family.name} · ${paletteName}`,
    accent,
    accentGlow: rgba(accent, 0.15),
    bgGradient: buildGradient(family.gradient, bg, bg2),
    surfaceBg,
    cardBorder,
    textColor: text,
    ambientLight: bg2,
    keyLight: bg,
    family: family.id,
    familyName: family.name,
    paletteName,
    isDark,
    bg,
    bg2,
    surface,
    muted,
    onAccent,
    headingFont: family.headingFont,
    bodyFont: family.bodyFont,
    radius: family.radius,
    frameRadius: family.frameRadius,
    cardStyle: family.cardStyle,
    decor: family.decor,
    titleCase: family.titleCase,
    headingWeight: family.headingWeight,
    layoutSequence: family.layoutSequence,
  };
}

export const THEME_LIST: ThemeConfig[] = THEME_FAMILIES.flatMap((family) =>
  (PALETTES[family.id] || []).map((row, i) => buildTheme(family, row, i))
);

export const THEME_MAP: Record<string, ThemeConfig> = Object.fromEntries(THEME_LIST.map((t) => [t.id, t]));

export const DEFAULT_THEME_ID = 'cashmere';
/** Special id: let the server design a theme that matches the prompt's topic. */
export const AUTO_THEME_ID = 'auto';

/** Fonts the app loads (index.html) that the art director may choose from. */
export const AVAILABLE_FONTS = {
  heading: [
    "'Playfair Display', serif",
    "'DM Serif Display', serif",
    "'Merriweather', serif",
    "'Lora', serif",
    "'Montserrat', sans-serif",
    "'Poppins', sans-serif",
    "'Space Grotesk', sans-serif",
    "'Bebas Neue', sans-serif",
    "'Nunito', sans-serif",
    "'Inter', sans-serif",
  ],
  body: [
    "'Inter', sans-serif",
    "'Lato', sans-serif",
    "'Source Sans 3', sans-serif",
    "'IBM Plex Sans', sans-serif",
    "'Nunito', sans-serif",
    "'Poppins', sans-serif",
    "'Lora', serif",
  ],
};

export function getTheme(id?: string | null): ThemeConfig {
  return (id && THEME_MAP[id]) || THEME_MAP[DEFAULT_THEME_ID];
}

/** CSS custom properties applied to a slide frame so every element follows the theme. */
export function themeCssVars(theme: ThemeConfig): Record<string, string> {
  const t = getResolved(theme);
  return {
    '--vd-bg': t.bg,
    '--vd-bg2': t.bg2,
    '--vd-surface': t.surfaceBg,
    '--vd-surface-solid': t.surface,
    '--vd-surface-2': rgba(t.textColor, t.isDark ? 0.08 : 0.05),
    '--vd-text': t.textColor,
    '--vd-muted': t.muted,
    '--vd-accent': t.accent,
    '--vd-accent-soft': rgba(t.accent, t.isDark ? 0.22 : 0.12),
    '--vd-accent-border': rgba(t.accent, 0.45),
    '--vd-on-accent': t.onAccent,
    '--vd-border': t.cardBorder,
    '--vd-heading-font': t.headingFont,
    '--vd-body-font': t.bodyFont,
    '--vd-heading-weight': String(t.headingWeight),
    '--vd-radius': t.radius,
    '--vd-frame-radius': t.frameRadius,
  } as Record<string, string>;
}

/** Fills in defaults for themes that were saved before the 100-theme upgrade. */
export function getResolved(theme: ThemeConfig) {
  const fallback = THEME_MAP[theme.id] || (theme.family && THEME_LIST.find((t) => t.family === theme.family)) || THEME_MAP[DEFAULT_THEME_ID];
  return {
    ...fallback,
    ...theme,
    bg: theme.bg || fallback.bg!,
    bg2: theme.bg2 || fallback.bg2!,
    surface: theme.surface || fallback.surface!,
    muted: theme.muted || fallback.muted!,
    onAccent: theme.onAccent || fallback.onAccent!,
    headingFont: theme.headingFont || fallback.headingFont!,
    bodyFont: theme.bodyFont || fallback.bodyFont!,
    radius: theme.radius ?? fallback.radius!,
    frameRadius: theme.frameRadius ?? fallback.frameRadius!,
    cardStyle: theme.cardStyle || fallback.cardStyle!,
    decor: theme.decor || fallback.decor!,
    titleCase: theme.titleCase || fallback.titleCase!,
    headingWeight: theme.headingWeight || fallback.headingWeight!,
    isDark: theme.isDark ?? fallback.isDark!,
    layoutSequence: theme.layoutSequence || fallback.layoutSequence!,
    motifIcons: theme.motifIcons || [],
  };
}
