import type { ShopEntry, ShopModel, ShopPart } from "../contracts";
import { MISSING_PICTURE as MISSING, canonicalId, hasNoPicture } from "./fortnite";
import { getStoreLinks } from "./shop-links";

const ENDPOINT = "https://fortnite-api.com/v2/shop";
const CACHE_TTL_MS = 10 * 60 * 1000;

type Images = { smallIcon?: string; icon?: string; featured?: string; small?: string; large?: string };
type UpstreamItem = { id: string; name: string; description?: string; type?: { displayValue?: string }; rarity?: { displayValue?: string }; series?: { value?: string } | null; images?: Images; variants?: Array<{ options?: unknown[] }> | null };
type UpstreamEntry = {
  offerId: string; regularPrice?: number; finalPrice?: number; outDate?: string; giftable?: boolean; sortPriority?: number;
  layout?: { name?: string; rank?: number };
  colors?: { color1?: string; color2?: string; color3?: string; textBackgroundColor?: string };
  tileSize?: string;
  banner?: { value?: string };
  bundle?: { name: string; image?: string };
  newDisplayAsset?: { renderImages?: Array<{ image?: string }> };
  brItems?: UpstreamItem[]; cars?: UpstreamItem[]; instruments?: UpstreamItem[];
  tracks?: Array<{ id: string; title: string; artist: string; albumArt?: string }>;
};
type UpstreamShop = { data?: { date?: string; entries?: UpstreamEntry[] } };

const hex = (value: string | undefined) => value && /^[\da-f]{6,8}$/i.test(value) ? `#${value.slice(0, 6)}` : null;

const CAR_TYPES: Record<string, string> = { Body: "Car", Skin: "Car Decal", Wheel: "Wheels" };

function mapPart(item: UpstreamItem): ShopPart {
  const { images } = item;
  const type = item.type?.displayValue ?? "Item";
  const large = images?.featured ?? images?.large ?? images?.icon ?? images?.small ?? images?.smallIcon;
  const small = images?.icon ?? images?.small ?? images?.smallIcon ?? large;
  const hidden = hasNoPicture(item.id);
  return {
    name: item.name, type: CAR_TYPES[type] ?? type, description: item.description?.trim() ?? "", rarity: item.series?.value ?? item.rarity?.displayValue ?? null,
    imageUrl: hidden ? MISSING : large ?? MISSING, thumbUrl: hidden ? MISSING : small ?? MISSING,
  };
}

function mapEntry(entry: UpstreamEntry): ShopEntry | null {
  const track = entry.tracks?.[0];
  const goods = [...entry.brItems ?? [], ...entry.cars ?? [], ...entry.instruments ?? []];
  const lead = goods[0];
  const name = entry.bundle?.name ?? lead?.name ?? track?.title;
  const imageUrl = goods.length === 1 && hasNoPicture(lead.id) ? MISSING : (track && !lead ? track.albumArt : undefined) ?? entry.newDisplayAsset?.renderImages?.[0]?.image ?? entry.bundle?.image
    ?? lead?.images?.featured ?? lead?.images?.large ?? lead?.images?.icon ?? lead?.images?.smallIcon ?? lead?.images?.small ?? track?.albumArt;
  if (!name || !imageUrl) return null;
  const kind: ShopEntry["kind"] = entry.bundle ? "Bundle" : entry.brItems?.length ? "Cosmetic" : track ? "Jam Track" : "Car or instrument";
  const tracks = entry.tracks ?? [];
  return {
    id: entry.offerId, name, kind, imageUrl,
    subtitle: entry.bundle ? `${goods.length + tracks.length} ${goods.length + tracks.length === 1 ? "item" : "items"}` : track && !lead ? track.artist : lead?.type?.displayValue ?? kind,
    rarity: lead?.series?.value ?? lead?.rarity?.displayValue ?? null,
    // The feed gives nearly every car a section of its own, so cars and wheels are kept together instead.
    section: entry.cars?.length ? "Cars" : entry.layout?.name?.trim() || "More offers",
    price: entry.finalPrice ?? null, regularPrice: entry.regularPrice ?? null,
    banner: entry.banner?.value ?? null, giftable: entry.giftable ?? false, leavesAt: entry.outDate ?? null,
    colors: [hex(entry.colors?.color1), hex(entry.colors?.color2) ?? hex(entry.colors?.color3), hex(entry.colors?.color3), hex(entry.colors?.textBackgroundColor)],
    size: Math.min(4, Math.max(1, Number(/^Size_(\d)/.exec(entry.tileSize ?? "")?.[1] ?? 1))),
    hasStyles: goods.some((item) => item.variants?.some((variant) => (variant.options?.length ?? 0) > 1)),
    contains: [...goods.map(mapPart), ...tracks.map((item) => ({ name: item.title, type: "Jam Track", description: `By ${item.artist}`, rarity: null, imageUrl: item.albumArt ?? MISSING, thumbUrl: item.albumArt ?? MISSING }))],
    storeUrl: null,
    cosmeticIds: [...goods, ...tracks].map((item) => canonicalId(item.id)),
  };
}

let cache: { expiresAt: number; shop: ShopModel } | undefined;

/** Today's item shop. The cache never outlives the daily reset at 00:00 UTC. */
export async function getLiveShop(): Promise<ShopModel> {
  if (cache && cache.expiresAt > Date.now()) return cache.shop;
  const links = getStoreLinks();
  const response = await fetch(ENDPOINT, { headers: { Accept: "application/json", "Accept-Encoding": "gzip", "User-Agent": "NEKOHUB/1.0" }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Shop API returned ${response.status}`);
  const { data } = await response.json() as UpstreamShop;
  const rank = (entry: UpstreamEntry) => entry.layout?.name?.trim() === "Jam Tracks" ? -2 : entry.layout?.rank ?? -1;
  const entries = [...data?.entries ?? []]
    .sort((a, b) => rank(b) - rank(a) || (b.sortPriority ?? 0) - (a.sortPriority ?? 0))
    .map(mapEntry).filter((entry): entry is ShopEntry => entry !== null);
  const linkFor = await links;
  for (const entry of entries) entry.storeUrl = linkFor({ name: entry.name, price: entry.price, isTrack: entry.kind === "Jam Track" });
  if (!entries.length) throw new Error("Shop API returned no usable offers");
  const now = new Date();
  const reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const shop = { date: data?.date ?? now.toISOString(), resetsAt: new Date(reset).toISOString(), entries };
  cache = { expiresAt: Math.min(Date.now() + CACHE_TTL_MS, reset), shop };
  return shop;
}
