import { Lang } from '../types/aura';

export interface NewsResult {
  source: string;
  headlines: string[];
}

export async function fetchFreeNews(lang: Lang): Promise<NewsResult> {
  const rssUrl =
    lang === 'fr'
      ? 'https://www.france24.com/fr/rss'
      : 'https://feeds.bbci.co.uk/news/world/rss.xml';
  const sourceName = lang === 'fr' ? 'France 24' : 'BBC World News';

  const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
  const resp = await fetch(endpoint);
  if (!resp.ok) {
    throw new Error(`News fetch failed (${resp.status})`);
  }

  const data = await resp.json();
  const items: Array<{ title?: string }> = Array.isArray(data?.items) ? data.items : [];
  const headlines = items
    .map((i) => (i.title ?? '').trim())
    .filter(Boolean)
    .slice(0, 3);

  if (headlines.length === 0) {
    throw new Error('No headlines returned');
  }

  return { source: sourceName, headlines };
}
