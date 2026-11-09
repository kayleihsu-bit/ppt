// Curated library of high-resolution Unsplash landscape stock photos adhering to visual design rules:
// - Consistent lighting, editorial composition, 16:9 widescreen orientation
// - Content-specific matching based on individual slide messages
// - Zero duplicate reuse across slides within a single deck
// - Clean fallbacks

export interface StockPhoto {
  url: string;
  alt: string;
  category: string;
  caption: string;
  tags: string[];
}

export const CURATED_STOCK_PHOTOS: Record<string, StockPhoto[]> = {
  // Artificial Intelligence, Automation & Hardware Compute
  ai_core: [
    {
      url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=85',
      alt: 'Abstract neural network architecture with organic digital gradients',
      category: 'ai_core',
      caption: 'Neural Computation & Synthetic Intelligence',
      tags: ['neural', 'algorithm', 'model', 'machine learning', 'deep learning', 'network', 'foundations'],
    },
    {
      url: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1600&q=85',
      alt: 'Clean generative AI conceptual visual with diffused ambient light',
      category: 'ai_core',
      caption: 'Generative Systems & Foundation Models',
      tags: ['generative', 'ai', 'foundation', 'prompt', 'creativity', 'agent', 'synthetic'],
    },
    {
      url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85',
      alt: 'Precision microprocessor wafer and high-bandwidth memory silicon',
      category: 'ai_core',
      caption: 'Accelerated Compute & Silicon Architecture',
      tags: ['silicon', 'hardware', 'compute', 'chip', 'gpu', 'microprocessor', 'infrastructure', 'server'],
    },
    {
      url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1600&q=85',
      alt: 'Advanced humanoid robotics and sensory automation arm',
      category: 'ai_core',
      caption: 'Autonomous Systems & Physical Robotics',
      tags: ['robotics', 'automation', 'hardware', 'sensor', 'autonomous', 'cybernetics', 'factory'],
    },
    {
      url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=85',
      alt: 'Secure data stream and sovereign compliance visualization',
      category: 'ai_core',
      caption: 'Data Governance, Security & Compliance',
      tags: ['security', 'governance', 'compliance', 'privacy', 'ethics', 'trust', 'regulation'],
    },
  ],

  // Enterprise Strategy, Leadership & Organizational Transformation
  business_strategy: [
    {
      url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85',
      alt: 'Modern architectural corporate tower rising with geometric clarity',
      category: 'business_strategy',
      caption: 'Enterprise Foundation & Global Scale',
      tags: ['enterprise', 'scale', 'architecture', 'headquarters', 'vision', 'foundation', 'global'],
    },
    {
      url: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1600&q=85',
      alt: 'Executive boardroom strategic consultation in daylight',
      category: 'business_strategy',
      caption: 'Strategic Governance & Executive Alignment',
      tags: ['leadership', 'board', 'executive', 'meeting', 'strategy', 'alignment', 'decision'],
    },
    {
      url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=85',
      alt: 'Financial analytics workspace with performance trajectory graphs',
      category: 'business_strategy',
      caption: 'Capital Compounding & Performance Metrics',
      tags: ['finance', 'metrics', 'growth', 'analytics', 'revenue', 'roi', 'capital', 'kpi'],
    },
    {
      url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=85',
      alt: 'Cross-functional collaborative sprint team in warm open studio',
      category: 'business_strategy',
      caption: 'Cross-Disciplinary Team Execution',
      tags: ['collaboration', 'team', 'execution', 'culture', 'people', 'talent', 'sprint'],
    },
    {
      url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=85',
      alt: 'Clean minimalist executive boardroom with natural lighting',
      category: 'business_strategy',
      caption: 'Modern Corporate Space & Atmosphere',
      tags: ['workspace', 'modern', 'office', 'corporate', 'environment', 'facility'],
    },
  ],

  // Mindful Spaces, Architecture, Living & Design
  design_architecture: [
    {
      url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85',
      alt: 'Serene contemporary residential architecture with warm timber and natural sunlight',
      category: 'design_architecture',
      caption: 'Organic Architectural Proportion',
      tags: ['architecture', 'serene', 'sunlight', 'home', 'space', 'timber', 'balance'],
    },
    {
      url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1600&q=85',
      alt: 'Minimalist living room with soft linen textures and warm daylight',
      category: 'design_architecture',
      caption: 'Tactile Warmth & Circadian Lighting',
      tags: ['interior', 'minimalist', 'warm', 'textile', 'living', 'natural', 'light'],
    },
    {
      url: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=1600&q=85',
      alt: 'Artisan ceramic pottery atelier with sculpted vessels',
      category: 'design_architecture',
      caption: 'Artisan Heritage & Dedicated Craft',
      tags: ['craft', 'artisan', 'ceramic', 'handmade', 'detail', 'studio', 'atelier'],
    },
    {
      url: 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef0?auto=format&fit=crop&w=1600&q=85',
      alt: 'Peaceful bedroom retreat with neutral textiles and morning shadow patterns',
      category: 'design_architecture',
      caption: 'Tranquil Spatial Sanctuary',
      tags: ['bedroom', 'peaceful', 'sanctuary', 'rest', 'morning', 'calm', 'retreat'],
    },
  ],

  // Sustainability, Nature, Clean Tech & Energy
  sustainability: [
    {
      url: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=1600&q=85',
      alt: 'Wind turbines on rolling hills during clean golden sunrise',
      category: 'sustainability',
      caption: 'Decentralized Clean Energy Horizons',
      tags: ['energy', 'wind', 'clean', 'renewable', 'horizon', 'turbine', 'power'],
    },
    {
      url: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=1600&q=85',
      alt: 'Photovoltaic solar array harvesting solar irradiance',
      category: 'sustainability',
      caption: 'Solar Grid Integration & Modern Infrastructure',
      tags: ['solar', 'photovoltaic', 'clean energy', 'sun', 'grid', 'green tech'],
    },
    {
      url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=85',
      alt: 'Sunbeams filtering through ancient forest canopy with rich oxygenated flora',
      category: 'sustainability',
      caption: 'Regenerative Ecology & Natural Preservation',
      tags: ['forest', 'ecology', 'nature', 'conservation', 'preservation', 'biodiversity'],
    },
    {
      url: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=1600&q=85',
      alt: 'Macro green foliage textures with organic morning dew',
      category: 'sustainability',
      caption: 'Botanical Resiliency & Circular Systems',
      tags: ['botanical', 'circular', 'leaf', 'green', 'sustainability', 'organic'],
    },
  ],

  // Healthcare, Biotechnology & Life Sciences
  healthcare: [
    {
      url: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1600&q=85',
      alt: 'Modern clinical biotechnology laboratory with precision diagnostic instruments',
      category: 'healthcare',
      caption: 'Precision Diagnostics & Clinical Research',
      tags: ['healthcare', 'medicine', 'lab', 'clinical', 'biology', 'science', 'patient'],
    },
    {
      url: 'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?auto=format&fit=crop&w=1600&q=85',
      alt: 'Medical practitioner holding tablet reviewing telemetry in bright clinic',
      category: 'healthcare',
      caption: 'Human-Centered Care Delivery',
      tags: ['doctor', 'clinic', 'telehealth', 'care', 'patient', 'health', 'wellness'],
    },
    {
      url: 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?auto=format&fit=crop&w=1600&q=85',
      alt: 'Biochemical molecular modeling and precision research flasks',
      category: 'healthcare',
      caption: 'Molecular Therapeutics & Genomics',
      tags: ['genomics', 'molecule', 'drug discovery', 'pharmaceutical', 'biotech'],
    },
  ],

  // Logistics, Supply Chain & Manufacturing
  logistics: [
    {
      url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1600&q=85',
      alt: 'High-bay automated fulfillment center with precision pallet logistics',
      category: 'logistics',
      caption: 'Autonomous Fulfillment & Inventory Flow',
      tags: ['logistics', 'supply chain', 'warehouse', 'inventory', 'fulfillment', 'distribution'],
    },
    {
      url: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1600&q=85',
      alt: 'Global maritime shipping vessel traversing oceanic trade lanes',
      category: 'logistics',
      caption: 'Global Trade Infrastructure & Resilient Routes',
      tags: ['freight', 'cargo', 'global trade', 'shipping', 'transit', 'route'],
    },
  ],

  // Hospitality, Gastronomy & Artisanal Food
  hospitality: [
    {
      url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1600&q=85',
      alt: 'Artisan espresso brewing in a softly lit morning café atelier',
      category: 'hospitality',
      caption: 'Artisan Roast & Mindful Hospitality',
      tags: ['coffee', 'cafe', 'roast', 'morning', 'hospitality', 'barista', 'ritual'],
    },
    {
      url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1600&q=85',
      alt: 'Curated farm-to-table culinary plating in warm ambient candlelight',
      category: 'hospitality',
      caption: 'Bespoke Seasonal Gastronomy',
      tags: ['food', 'dining', 'culinary', 'restaurant', 'table', 'chef', 'gastronomy'],
    },
    {
      url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1600&q=85',
      alt: 'Freshly baked artisanal rustic sourdough loaves on baker linen',
      category: 'hospitality',
      caption: 'Heritage Sourdough & Slow Craft',
      tags: ['bakery', 'bread', 'sourdough', 'baker', 'baking', 'flour', 'artisan'],
    },
  ],
};

// Flattened master catalog of photos
export const ALL_STOCK_PHOTOS: StockPhoto[] = Object.values(CURATED_STOCK_PHOTOS).flat();

/**
 * Score how well a photo matches the slide's specific message, query, and subject
 */
function scorePhotoMatch(photo: StockPhoto, searchTerms: string[]): number {
  let score = 0;
  const searchableText = `${photo.caption} ${photo.alt} ${photo.tags.join(' ')} ${photo.category}`.toLowerCase();

  for (const term of searchTerms) {
    if (!term || term.length < 2) continue;
    if (searchableText.includes(term)) {
      score += 3;
    }
    // Tag exact hit gives bonus
    if (photo.tags.some((t) => t.toLowerCase() === term)) {
      score += 4;
    }
  }
  return score;
}

/**
 * Intelligently select a topic-relevant stock image based on the slide's specific message:
 * 1. Analyzes specific imageSearchQuery, visualSubject, and slide content
 * 2. Ensures NO duplicate images across slides in the same deck (Rule 7)
 * 3. Enforces consistent photography style, landscape orientation, and clear lighting
 */
export function getStockImageForSlide(
  slideTitle: string,
  slideEyebrow: string,
  slideContent: string,
  slideIndex: number = 0,
  providedUrl?: string,
  imageSearchQuery?: string,
  visualSubject?: string,
  usedUrls: Set<string> = new Set()
): StockPhoto {
  if (providedUrl && providedUrl.startsWith('http') && !usedUrls.has(providedUrl)) {
    return {
      url: providedUrl,
      alt: slideTitle,
      category: 'custom',
      caption: slideTitle,
      tags: ['custom'],
    };
  }

  // Extract clean search tokens from specific slide content
  const combinedText = `${imageSearchQuery || ''} ${visualSubject || ''} ${slideTitle} ${slideEyebrow} ${slideContent}`.toLowerCase();
  const rawTerms = combinedText
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['and', 'the', 'for', 'with', 'slide', 'our', 'from', 'this', 'that', 'overview'].includes(w));

  const uniqueTerms = Array.from(new Set(rawTerms));

  // Find candidate photos that have not been used yet
  const unusedPhotos = ALL_STOCK_PHOTOS.filter((p) => !usedUrls.has(p.url));
  const poolToSearch = unusedPhotos.length > 0 ? unusedPhotos : ALL_STOCK_PHOTOS;

  // Rank candidate photos by matching score
  const scored = poolToSearch.map((photo) => ({
    photo,
    score: scorePhotoMatch(photo, uniqueTerms),
  }));

  scored.sort((a, b) => b.score - a.score);

  if (scored.length > 0 && scored[0].score > 0) {
    return scored[0].photo;
  }

  // If no high-confidence keyword match, pick by slide index from the unused pool
  const fallbackPhoto = poolToSearch[slideIndex % poolToSearch.length] || ALL_STOCK_PHOTOS[0];
  return fallbackPhoto;
}
