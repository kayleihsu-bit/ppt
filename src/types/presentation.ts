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
  | 'showcase-fullscreen';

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
  icon?: string; // Iconify id, e.g. "ph:fish"
}

export interface SlideChart {
  type: 'bar' | 'line' | 'pie' | 'donut';
  title: string;
  unit?: string;
  labels: string[];
  values: number[];
  source?: string;
  illustrative?: boolean; // true when numbers are estimates, not sourced data
}

export interface DeckSource {
  title: string;
  url: string;
  publisher?: string;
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
  chart?: SlideChart;
  visualMode?: 'stock-image' | '3d-model' | 'data-diagram' | 'clean-graphic';
  visualSubject?: string;
  imageSearchQuery?: string;
  visualLayoutType?: 'hero-full' | 'editorial-split' | 'supporting-aside' | 'chart-metric' | 'graphic-card';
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
  motifIcons?: string[]; // Iconify ids, e.g. "ph:waves"
  isCustom?: boolean; // generated from the prompt's topic
  topic?: string;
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
  designSystem?: PresentationDesignSystem;
  requirements?: PromptRequirements;
  customTheme?: ThemeConfig; // topic-matched theme designed for this deck
  sources?: DeckSource[];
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
