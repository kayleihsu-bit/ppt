import type { EconGraph } from '../utils/econGraphs';
export type SlideLayout =
  | 'hero-split'
  | 'hero-full'
  | 'editorial-split'
  | 'supporting-aside'
  | 'chart-metric'
  | 'graphic-card'
  | 'metric-trio'
  | 'three-pillars'
  | 'quote-spotlight'
  | 'timeline-milestone'
  | 'showcase-fullscreen'
  | 'comparison'
  | 'grid-cards'
  | 'big-statement'
  | 'references'
  | 'econ-graph';

/** What a slide is FOR. The AI picks one (or the user asks for one) and the layout follows from it. */
export type SlideKind =
  | 'hero'
  | 'story'
  | 'pillars'
  | 'metrics'
  | 'timeline'
  | 'quote'
  | 'comparison'
  | 'grid'
  | 'statement'
  | 'graph';

/** Overall look of a deck. Classic = the original layouts; the others redraw every slide. */
export type DeckStyle = 'classic' | 'cinematic' | 'showcase' | 'morph';

export const DECK_STYLES: { id: DeckStyle; label: string; desc: string }[] = [
  { id: 'classic', label: 'Classic', desc: 'Clean cards, charts and photos' },
  { id: 'cinematic', label: 'Cinematic', desc: 'Full-screen photos, big type, movie-style motion' },
  { id: 'showcase', label: 'Showcase', desc: 'Product-website look: bold headline, colour panel' },
  { id: 'morph', label: 'Morph', desc: 'Logo intro, flying contents tabs, pinned photos' },
];

/** Icons the AI can pick when the topic has no real logo (names match lucide-react icons). */
export const BRAND_ICONS = [
  'Coffee', 'Leaf', 'Globe', 'Rocket', 'Heart', 'Brain', 'Car', 'Plane', 'Cpu', 'Music', 'BookOpen', 'Briefcase',
  'Camera', 'ShoppingBag', 'Utensils', 'Dumbbell', 'Landmark', 'Sun', 'Droplets', 'Building2', 'GraduationCap',
  'Palette', 'Ship', 'Zap', 'Sparkles', 'Shield', 'TrendingUp', 'Users', 'Stethoscope', 'Trees',
] as const;

/** The deck's "logo": a real brand logo image when the topic is a company, otherwise an icon. */
export interface DeckBrand {
  name: string;
  logoUrl?: string;
  icon?: string;
}

export interface SlideColumn {
  heading: string;
  points: string[];
}

export type ThreeArchetype =
  | 'sculpted-ribbon'
  | 'organic-bloom'
  | 'crystalline-gem'
  | 'serene-arch'
  | 'harmony-globe'
  | 'fluid-wave';

export type MaterialFinish = 'champagne' | 'rose-quartz' | 'sage' | 'alabaster' | 'pearl' | 'terracotta';

export type CameraPreset = 'cinematic' | 'isometric' | 'front' | 'top-down';

export type SlideTransition =
  | 'cube-flip'
  | 'depth-zoom'
  | 'parallax-orbit'
  | 'isometric-reveal'
  | 'glass-fade';

export interface SlideMetric {
  label: string;
  value: string;
  trend?: string;
  change?: string;
}

export interface SlideBullet {
  title: string;
  desc: string;
  icon?: string;
  /** Small label above the item, e.g. "Strength", "1998", "Step 2". */
  tag?: string;
}

export interface SlideQuote {
  text: string;
  author: string;
  role: string;
}

export interface ThreeSettings {
  material: MaterialFinish;
  cameraAngle: CameraPreset;
  animationSpeed: number;
  wireframe: boolean;
  exploded: number; // 0 to 1
}

export interface Slide {
  id: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  content: string;
  bulletPoints: SlideBullet[];
  metrics: SlideMetric[];
  quote: SlideQuote;
  layout: SlideLayout;
  threeArchetype: ThreeArchetype;
  threeSettings: ThreeSettings;
  speakerNotes: string;
  transition: SlideTransition;
  imageUrl?: string;
  imageKeyword?: string;
  imageCaption?: string;
  imageCredit?: string;
  imageSource?: string;
  imageLink?: string;
  visualMode?: 'stock-image' | '3d-model' | 'data-diagram' | 'clean-graphic';
  visualSubject?: string;
  imageSearchQuery?: string;
  visualLayoutType?: 'hero-full' | 'editorial-split' | 'supporting-aside' | 'chart-metric' | 'graphic-card';
  kind?: SlideKind;
  /** Two columns for comparison slides (A vs B, pros vs cons, before vs after). */
  columns?: SlideColumn[];
  /** Label for the chart on data slides. */
  chartTitle?: string;
  /** Group mode: who presents this slide. */
  presenter?: string;
  /** Economics diagram (supply & demand, cost curves, monopoly…) */
  econGraph?: EconGraph;
  /** Sources slide: names of the course files used (the reference list itself is built from the deck). */
  sources?: { courseFiles: string[] };
}


export interface PresentationDesignSystem {
  name: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
    text: string;
  };
  photographyStyle: string;
  typography: {
    headingFont: string;
    bodyFont: string;
  };
}

export interface ThemeConfig {
  id: string;
  name: string;
  accent: string;
  accentGlow: string;
  bgGradient: string;
  surfaceBg: string;
  cardBorder: string;
  textColor: string;
  ambientLight: string;
  keyLight: string;
  // ---- 100-theme library fields (optional so older saved decks still load) ----
  family?: string;
  familyName?: string;
  paletteName?: string;
  isDark?: boolean;
  bg?: string;
  bg2?: string;
  surface?: string;
  muted?: string;
  onAccent?: string;
  headingFont?: string;
  bodyFont?: string;
  radius?: string;
  frameRadius?: string;
  cardStyle?: 'glass' | 'solid' | 'outline' | 'flat' | 'shadow';
  decor?: string;
  titleCase?: 'none' | 'upper';
  headingWeight?: number;
  layoutSequence?: SlideLayout[];
}

export interface PromptRequirements {
  slideCount: number;
  slideCountSource: 'prompt' | 'selector' | 'default';
  headings: string[];
  slidePlan: string[];
  topic: string;
  audience?: string;
  tone?: string;
  mustInclude: string[];
  checks: { label: string; passed: boolean }[];
}

export interface PresentationDeck {
  id: string;
  title: string;
  subtitle: string;
  theme: string;
  style?: DeckStyle;
  brand?: DeckBrand;
  designSystem?: PresentationDesignSystem;
  requirements?: PromptRequirements;
  /** Target talk length in minutes (drives the practice timer). */
  talkMinutes?: number;
  /** Group mode: presenters in order. */
  presenters?: string[];
  slides: Slide[];
  createdAt: number;
  updatedAt: number;
  version: number;
}

export interface VersionSnapshot {
  id: string;
  version: number;
  timestamp: number;
  author: string;
  label: string;
  deck: PresentationDeck;
}

export interface Collaborator {
  id: string;
  name: string;
  role: string;
  avatarBg: string;
  color: string;
  activeSlideId: string;
  cursor?: { x: number; y: number };
  status: 'online' | 'editing' | 'viewing';
}

export interface SlideComment {
  id: string;
  slideId: string;
  author: string;
  avatarBg: string;
  content: string;
  timestamp: number;
  resolved: boolean;
}
