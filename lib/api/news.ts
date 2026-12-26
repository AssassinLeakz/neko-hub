type UpstreamNewsItem = { id?: string; title?: string; tabTitle?: string; body?: string; image?: string; tileImage?: string; sortingPriority?: number; hidden?: boolean };
type UpstreamSection = { hash?: string; date?: string; image?: string; motds?: UpstreamNewsItem[]; messages?: UpstreamNewsItem[] };
type UpstreamResponse = { status: number; data: { br?: UpstreamSection; stw?: UpstreamSection } };

export type NewsItem = { id: string; section: "Battle Royale" | "Save the World"; title: string; body: string; imageUrl: string; date: string; priority: number };

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { expiresAt: number; data: NewsItem[] } | undefined;

export async function getLiveNews(): Promise<NewsItem[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.data;
  const response = await fetch("https://fortnite-api.com/v2/news?language=en", { headers: { Accept: "application/json", "User-Agent": "NEKOHUB/1.0" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Fortnite-API returned ${response.status}`);
  const payload = await response.json() as UpstreamResponse;
  const sections: Array<[NewsItem["section"], UpstreamSection | undefined]> = [["Battle Royale", payload.data.br], ["Save the World", payload.data.stw]];
  const data = sections.flatMap(([section, feed]) => [...(feed?.motds ?? []), ...(feed?.messages ?? [])]
    .filter((item) => !item.hidden && item.title)
    .map((item) => ({ id: item.id ?? `${section}-${item.title}`, section, title: item.title!, body: item.body ?? "Open Fortnite to learn more.", imageUrl: item.tileImage ?? item.image ?? "/neko-fox.png", date: feed?.date ?? new Date().toISOString(), priority: item.sortingPriority ?? 0 })))
    .sort((a, b) => b.priority - a.priority);
  cache = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  return data;
}
