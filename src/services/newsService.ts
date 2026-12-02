import { Lang } from '../types/aura';

export interface NewsResult {
  source: string;
  headlines: string[];
}

interface FeedOption {
  source: string;
  url: string;
}

const FR_FEEDS: FeedOption[] = [
  { source: 'Mosaïque FM (Tunisie)', url: 'https://www.mosaiquefm.net/fr/rss' },
  { source: 'Kapitalis (Tunisie)', url: 'https://kapitalis.com/tunisie/feed/' },
  { source: 'France 24', url: 'https://www.france24.com/fr/rss' },
];

const EN_FEEDS: FeedOption[] = [
  { source: 'BBC World News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
];

export async function fetchFreeNews(lang: Lang): Promise<NewsResult> {
  const candidates = lang === 'fr' ? FR_FEEDS : EN_FEEDS;

  for (const feed of candidates) {
    try {
      const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
      const resp = await fetch(endpoint);
      if (!resp.ok) continue;

      const data = await resp.json();
      const items: Array<{ title?: string }> = Array.isArray(data?.items) ? data.items : [];
      const headlines = items
        .map((i) => (i.title ?? '').trim())
        .filter(Boolean)
        .slice(0, 3);

      if (headlines.length > 0) {
        return { source: feed.source, headlines };
      }
    } catch {
      // Try next fallback feed
    }
  }

  throw new Error('All news feeds unavailable');
}
