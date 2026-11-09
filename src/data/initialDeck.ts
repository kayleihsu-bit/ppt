import { PresentationDeck, ThemeConfig } from '../types/presentation';

export const THEMES: Record<string, ThemeConfig> = {
  cashmere: {
    id: 'cashmere',
    name: 'Warm Cashmere & Cream',
    accent: '#d97706', // warm amber-600
    accentGlow: 'rgba(217, 119, 6, 0.15)',
    bgGradient: 'radial-gradient(ellipse at 60% 40%, #fdfbf7 0%, #f5f0e8 60%, #ece5d8 100%)',
    surfaceBg: 'rgba(255, 255, 255, 0.85)',
    cardBorder: 'rgba(215, 204, 185, 0.5)',
    textColor: '#292524',
    ambientLight: '#fef3c7',
    keyLight: '#ffedd5',
  },
  sage: {
    id: 'sage',
    name: 'Eucalyptus & Soft Linen',
    accent: '#059669', // emerald/sage
    accentGlow: 'rgba(5, 150, 105, 0.15)',
    bgGradient: 'radial-gradient(ellipse at 60% 40%, #fbfdfc 0%, #edf5f0 60%, #e0ece4 100%)',
    surfaceBg: 'rgba(255, 255, 255, 0.85)',
    cardBorder: 'rgba(167, 196, 178, 0.45)',
    textColor: '#1f2937',
    ambientLight: '#ecfdf5',
    keyLight: '#d1fae5',
  },
  blush: {
    id: 'blush',
    name: 'Petal Rose & Champagne',
    accent: '#e11d48', // soft rose
    accentGlow: 'rgba(225, 29, 72, 0.12)',
    bgGradient: 'radial-gradient(ellipse at 60% 40%, #fffbfb 0%, #fdf2f2 60%, #fce7e7 100%)',
    surfaceBg: 'rgba(255, 255, 255, 0.88)',
    cardBorder: 'rgba(253, 205, 211, 0.5)',
    textColor: '#33272b',
    ambientLight: '#ffe4e6',
    keyLight: '#fff1f2',
  },
  lavender: {
    id: 'lavender',
    name: 'Morning Mist & Lilac',
    accent: '#7c3aed', // soft purple
    accentGlow: 'rgba(124, 58, 237, 0.12)',
    bgGradient: 'radial-gradient(ellipse at 60% 40%, #fcfbfe 0%, #f5f0fa 60%, #eae2f3 100%)',
    surfaceBg: 'rgba(255, 255, 255, 0.85)',
    cardBorder: 'rgba(221, 204, 238, 0.5)',
    textColor: '#2c2538',
    ambientLight: '#f3e8ff',
    keyLight: '#fae8ff',
  },
};

export const INITIAL_DECK: PresentationDeck = {
  id: 'deck-lumina-harmony',
  title: 'Lumina: The Art of Mindful Spaces',
  subtitle: 'A warm architectural study on light, organic textures, and human well-being',
  theme: 'cashmere',
  designSystem: {
    name: 'Tactile Architecture & Mindful Living',
    palette: {
      primary: '#292524',
      secondary: '#78716c',
      accent: '#d97706',
      surface: '#fdfbf7',
      text: '#1c1917',
    },
    photographyStyle: 'Warm natural daylight, authentic architectural proportions, muted linen & travertine tones, landscape 16:9',
    typography: {
      headingFont: 'Playfair Display, serif',
      bodyFont: 'Inter, sans-serif',
    },
  },
  createdAt: Date.now() - 3600000 * 24,
  updatedAt: Date.now() - 1000 * 60 * 15,
  version: 2,
  slides: [
    {
      id: 'slide-lumina-01',
      title: 'Designing for Serenity and Belonging',
      eyebrow: '01 / WELCOME & VISION',
      subtitle: 'Where natural light meets tactile warmth and understated elegance',
      visualSubject: 'Contemporary warm timber living space with diffused morning daylight',
      imageSearchQuery: 'serene residential architecture warm sunlight natural timber',
      visualLayoutType: 'hero-full',
      content:
        'Lumina creates environments where people naturally exhale. By pairing gentle organic curves with warm natural materials and diffused daylight, we craft spaces that restore peace and inspire genuine connection.',
      bulletPoints: [
        {
          title: 'Sensory Balance',
          desc: 'Harmonious acoustics and tactile surfaces that soften daily pace.',
        },
        {
          title: 'Sunlight Choreography',
          desc: 'Window placements aligned with natural circadian daylight rhythms.',
        },
        {
          title: 'Sustainable Craft',
          desc: 'Ethically sourced linen, warm sandstone, and reclaimed white oak.',
        },
      ],
      metrics: [
        { label: 'Wellbeing Uplift', value: '+78%', trend: 'Resident calm survey', change: 'Significant' },
        { label: 'Natural Light Access', value: '92%', trend: 'Living areas illuminated', change: '+34%' },
        { label: 'Organic Materials', value: '100%', trend: 'Non-toxic certifications', change: 'Verified' },
      ],
      quote: {
        text: 'A truly beautiful space never demands attention; it gently embraces the people within it.',
        author: 'Claire Delacroix',
        role: 'Design Director & Founder',
      },
      layout: 'hero-split',
      threeArchetype: 'sculpted-ribbon',
      threeSettings: {
        material: 'champagne',
        cameraAngle: 'cinematic',
        animationSpeed: 0.7,
        wireframe: false,
        exploded: 0,
      },
      speakerNotes:
        'Welcome our guests with warmth. Share our belief that luxury today is not about excess ornamentation, but about peace, breathing room, and soft natural beauty.',
      transition: 'glass-fade',
      imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      imageCaption: 'Organic Architectural Proportion & Daylight',
      imageKeyword: 'mindful interior architecture',
      visualMode: 'stock-image',
    },
    {
      id: 'slide-lumina-02',
      title: 'The Three Principles of Soft Living',
      eyebrow: '02 / PHILOSOPHY',
      subtitle: 'A mindful approach to spatial harmony and emotional resonance',
      visualSubject: 'Natural textured living interior with soft linen textiles and daylight',
      imageSearchQuery: 'minimalist living room linen textures warm daylight interior',
      visualLayoutType: 'supporting-aside',
      content:
        'Our design philosophy is anchored in three quiet pillars that guide every interior composition, choice of fabric, and architectural curve.',
      bulletPoints: [
        {
          title: 'Tactile Warmth',
          desc: 'Brushed travertine, boucle wool, and hand-finished ceramics that invite touch.',
        },
        {
          title: 'Quiet Symmetry',
          desc: 'Soft arched openings and gentle geometry that soothe the visual senses.',
        },
        {
          title: 'Living Flora',
          desc: 'Integrated indoor courtyards and native flora connecting room to earth.',
        },
      ],
      metrics: [
        { label: 'Acoustic Comfort', value: '28 dB', trend: 'Whisper-level tranquility', change: 'Optimal' },
        { label: 'Client Affinity', value: '98%', trend: 'Five-year retention', change: 'Cherished' },
        { label: 'Artisan Partners', value: '45+', trend: 'Local heritage studios', change: 'Handcrafted' },
      ],
      quote: {
        text: 'Simplicity is about subtracting the obvious and adding the meaningful.',
        author: 'John Maeda',
        role: 'Author & Designer',
      },
      layout: 'three-pillars',
      threeArchetype: 'organic-bloom',
      threeSettings: {
        material: 'rose-quartz',
        cameraAngle: 'isometric',
        animationSpeed: 0.8,
        wireframe: false,
        exploded: 0.08,
      },
      speakerNotes:
        'Walk through the three soft pillars. Highlight the organic bloom 3D sculpture or photography representing continuous natural unfolding.',
      transition: 'depth-zoom',
      imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
      imageCaption: 'Tactile Warmth & Circadian Lighting',
      imageKeyword: 'natural textures living room',
      visualMode: 'stock-image',
    },
    {
      id: 'slide-lumina-03',
      title: 'Lasting Impact & Client Appreciation',
      eyebrow: '03 / STORIES & METRICS',
      subtitle: 'Reflecting on five years of tranquil homes and creative studios',
      visualSubject: 'Artisan craft atelier with sculpted ceramic vessels and tactile materials',
      imageSearchQuery: 'ceramic pottery artisan atelier craft studio craftsmanship',
      visualLayoutType: 'chart-metric',
      content:
        'Over 140 bespoke sanctuaries completed across Kyoto, Provence, Copenhagen, and Carmel-by-the-Sea, celebrated for their enduring grace and restful spirit.',
      bulletPoints: [
        {
          title: 'Residential Sanctuaries',
          desc: 'Bespoke coastal and mountain residences crafted with gentle proportions.',
        },
        {
          title: 'Mindful Workspaces',
          desc: 'Creative studios and boutique ateliers engineered for quiet focus.',
        },
        {
          title: 'Community Spaces',
          desc: 'Tea salons and wellness pavilions fostering unhurried human connection.',
        },
      ],
      metrics: [
        { label: 'Completed Spaces', value: '142', trend: 'Across 12 serene cities', change: 'Growing' },
        { label: 'Artisan Dedication', value: '18k hrs', trend: 'Hand-finished carpentry', change: 'Pure Care' },
        { label: 'Carbon Neutrality', value: '100%', trend: 'Local sustainable sourcing', change: 'Net Zero' },
      ],
      quote: {
        text: 'Coming home to our Lumina residence feels like a gentle breath of fresh mountain air every evening.',
        author: 'Hannah & Mateo Rossi',
        role: 'Homeowners, Provence Retreat',
      },
      layout: 'metric-trio',
      threeArchetype: 'serene-arch',
      threeSettings: {
        material: 'sage',
        cameraAngle: 'front',
        animationSpeed: 0.6,
        wireframe: false,
        exploded: 0.12,
      },
      speakerNotes:
        'Highlight the homeowner testimonial. People choose Lumina not for status, but for how it makes them and their families feel every morning.',
      transition: 'parallax-orbit',
      imageUrl: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=1200&q=80',
      imageCaption: 'Artisan Atelier & Craft Dedication',
      imageKeyword: 'artisan craftsmanship studio',
      visualMode: 'stock-image',
    },
    {
      id: 'slide-lumina-04',
      title: 'Our Journey Together & Next Steps',
      eyebrow: '04 / COLLABORATION',
      subtitle: 'Four graceful steps to bring your personal sanctuary to life',
      visualSubject: 'Tranquil bedroom sanctuary retreat with warm morning light',
      imageSearchQuery: 'peaceful bedroom sanctuary morning light linen retreat',
      visualLayoutType: 'editorial-split',
      content:
        'Every project begins with a relaxed conversation over tea, listening deeply to how you love to live, work, read, and rest.',
      bulletPoints: [
        {
          title: 'Phase 1: Listening & Light',
          desc: 'Mapping sun trajectories and exploring textures that bring you joy.',
        },
        {
          title: 'Phase 2: Tactile Mood & Form',
          desc: 'Physical material boards featuring stone, wood, and pure textiles.',
        },
        {
          title: 'Phase 3: Artisan Collaboration',
          desc: 'Collaborating with master craftspeople to sculpt bespoke elements.',
        },
        {
          title: 'Phase 4: Peaceful Handover',
          desc: 'Curated styling and sensory tuning before your first tranquil evening.',
        },
      ],
      metrics: [
        { label: 'Design Precision', value: '100%', trend: 'Bespoke detailing', change: 'Unrushed' },
        { label: 'Material Life', value: '50+ yrs', trend: 'Heritage durability', change: 'Generational' },
        { label: 'Happiness Index', value: '9.9/10', trend: 'Post-move evaluations', change: 'Loved' },
      ],
      quote: {
        text: 'Home is not a place; it is a warm, unhurried feeling of coming back to yourself.',
        author: 'Lumina Studio',
        role: 'Design Philosophy Collective',
      },
      layout: 'timeline-milestone',
      threeArchetype: 'crystalline-gem',
      threeSettings: {
        material: 'alabaster',
        cameraAngle: 'cinematic',
        animationSpeed: 0.7,
        wireframe: false,
        exploded: 0.05,
      },
      speakerNotes:
        'Close on a warm, personal note. Invite the audience to explore the materials board or ask questions about their own future spaces.',
      transition: 'isometric-reveal',
      imageUrl: 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef0?auto=format&fit=crop&w=1200&q=80',
      imageCaption: 'Tranquil Spatial Sanctuary Handover',
      imageKeyword: 'peaceful interior retreat',
      visualMode: 'stock-image',
    },
  ],
};
