// Browser-side helper for the server's live stock photo search (/api/images/search).

export interface ImageResult {
  url: string; // full-size image used on the slide
  thumb: string; // small preview
  alt: string;
  credit: string; // photographer / author
  source: string; // Pexels, Unsplash, Openverse, Wikimedia Commons, Library
  link?: string; // page to credit / view original
  width?: number;
  height?: number;
}

export async function searchImages(query: string, count = 12): Promise<ImageResult[]> {
  const res = await fetch(`/api/images/search?q=${encodeURIComponent(query)}&count=${count}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Image search failed (${res.status})`);
  return Array.isArray(data.results) ? data.results : [];
}
