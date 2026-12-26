type UpstreamMessage = { title?: string | null; body?: string | null; image?: string | null; hidden?: boolean };
type UpstreamFeed = { id: string; lastModified: string; messages?: UpstreamMessage[] };
type UpstreamResponse = { data: UpstreamFeed[] };

export type NewsItem = { id: string; section: string; title: string; body: string; imageUrl: string; date: string };

const ENDPOINT = "https://prod.fn-api.cc/v1/news";
const CACHE_TTL_MS = 5 * 60 * 1000;
/** The feeds shown on the site. The others are empty or only hold test posts. */
const SECTIONS: Record<string, string> = {
  br: "Battle Royale", brv2: "Battle Royale", stw: "Save the World", survival: "Save the World",
  creative: "Creative", creativev2: "Creative", battlepass: "Battle Pass", emergency: "Alerts", emergencyv1: "Alerts",
};
let cache: { expiresAt: number; data: NewsItem[] } | undefined;

export async function getLiveNews(): Promise<NewsItem[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.data;
  const response = await fetch(ENDPOINT, { headers: { Accept: "application/json", "User-Agent": "NEKOHUB/1.0" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`The news source returned ${response.status}`);
  const payload = await response.json() as UpstreamResponse;
  const data = payload.data
    .filter((feed) => SECTIONS[feed.id])
    .flatMap((feed) => (feed.messages ?? [])
      .filter((message) => !message.hidden && message.title?.trim())
      .map((message, index) => ({ id: `${feed.id}-${index}`, section: SECTIONS[feed.id], title: message.title!.trim(), body: message.body?.trim() || "Open Fortnite to learn more.", imageUrl: message.image || "/neko-fox.png", date: feed.lastModified })))
    // The source only dates each feed, not each post.
    .sort((a, b) => b.date.localeCompare(a.date));
  cache = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  return data;
}
