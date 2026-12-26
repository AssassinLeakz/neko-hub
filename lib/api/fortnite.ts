import { CosmeticType, type CosmeticModel, type StyleGroup } from "../contracts/cosmetics";

/** Tried in order. The first has every category, the others only Battle Royale items. All are large, so compression matters: about 2 MB on the wire instead of 17 to 42 MB. */
const SOURCES = ["https://fortnite-api.com/v2/cosmetics", "https://fortnite-api.com/v2/cosmetics/br", "https://prod.fn-api.cc/v1/cosmetics"];
const LATEST_ENDPOINT = "https://fortnite-api.com/v2/cosmetics/new";
const CACHE_TTL_MS = 15 * 60 * 1000;
type Raw = Record<string, unknown>;

/** Names for the feed's own type codes. The original six types are recognised by category() instead. */
const BR_TYPES: Record<string, CosmeticType> = {
  shoe: "Shoes", sidekick: "Sidekick", pet: "Pet", petcarrier: "Pet", contrail: "Contrail", aura: "Aura", music: "Lobby Music",
  spray: "Spray", emoji: "Emoticon", loadingscreen: "Loading Screen", banner: "Banner", toy: "Toy",
};
const OTHER_TYPES: Record<string, Record<string, CosmeticType>> = {
  instruments: { guitar: "Guitar", bass: "Bass", drum: "Drums", keyboard: "Keytar", mic: "Microphone" },
  cars: { body: "Car", skin: "Car Decal", wheel: "Wheels", booster: "Boost", drifttrail: "Drift Trail" },
  legoKits: { legoset: "LEGO Build", legoprop: "LEGO Decor" },
};
/** Entries that are only stand-ins, not things you can own. */
const STAND_INS = new Set(["null", "tbd", "blank", "random"]);
/** Items whose only picture in the feed is a pink "Placeholder" square. */
const NO_PICTURE = new Set(["carbody_catnapalto", "carskin_catnapaltowisdomfinished01", "carskin_catnapaltowisdomfinished02", "wheel_catnapalto01", "wheel_rl246"]);
export const MISSING_PICTURE = "/neko-fox.png";
export const hasNoPicture = (externalId: string) => NO_PICTURE.has(externalId.toLowerCase());

function record(value: unknown): Raw | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Raw : undefined;
}

function text(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  const object = record(value);
  if (!object) return undefined;
  for (const key of ["displayValue", "value", "name", "label", "title", "text", "url"]) {
    const found = object[key];
    if (typeof found === "string" && found.trim()) return found.trim();
  }
  return undefined;
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    const found = text(value);
    if (found) return found;
  }
  return undefined;
}

function imageUrl(item: Raw): string | undefined {
  const images = record(item.images) ?? record(item.image);
  const candidates = [
    item.iconUrl, item.icon, item.imageUrl, item.imageURL, item.image,
    images?.icon, images?.smallIcon, images?.small, images?.displayIcon,
    item.displayIcon, images?.featured, images?.large,
  ];
  for (const candidate of candidates) {
    const url = text(candidate);
    if (url && /^https?:\/\//i.test(url)) return url;
  }
  return undefined;
}

function category(value: string | undefined): CosmeticModel["type"] | undefined {
  const normalized = value?.toLowerCase().replace(/[\s_-]/g, "");
  const types: Record<string, CosmeticModel["type"]> = {
    outfit: "Outfit", skin: "Outfit", backpack: "Back Bling", backbling: "Back Bling",
    pickaxe: "Pickaxe", harvestingtool: "Pickaxe", glider: "Glider", emote: "Emote", wrap: "Wrap",
  };
  return normalized ? types[normalized] ?? CosmeticType.safeParse(value).data : undefined;
}

function rarity(item: Raw): CosmeticModel["rarity"] {
  const series = firstText(item.series, item.seriesName);
  if (series?.toLowerCase().includes("marvel")) return "Marvel Series";
  const value = firstText(item.rarity, item.rarityName, record(item.rarity)?.displayValue)?.toLowerCase() ?? "";
  if (value.includes("legendary")) return "Legendary";
  if (value.includes("epic")) return "Epic";
  if (value.includes("uncommon")) return "Uncommon";
  if (value.includes("common")) return "Common";
  return "Rare";
}

const rarityColors: Record<CosmeticModel["rarity"], string> = {
  "Common": "#8d9691", "Uncommon": "#55a74e", "Rare": "#4389e9", "Epic": "#7541ac",
  "Legendary": "#ee9b27", "Marvel Series": "#c9463d",
};

function safeColor(value: unknown): string | undefined {
  const color = text(value);
  if (!color) return undefined;
  const normalized = color.startsWith("#") ? color : /^[\da-f]{3,8}$/i.test(color) ? `#${color}` : color;
  return /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|hsla?\([\d.,%\s]+\))$/i.test(normalized) ? normalized : undefined;
}

export function canonicalId(externalId: string) {
  const normalized = externalId.toLowerCase().replace(/[^a-z0-9]/g, "");
  // Long ids are shortened, with a hash of the whole id so that variants stay apart.
  return `cos_${normalized.length > 28 ? normalized.slice(0, 21) + shortHash(normalized) : normalized.padEnd(8, "0")}`;
}

function identity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function getRecentAddedDates() {
  const dates = new Map<string, string>();
  try {
    const response = await fetch(LATEST_ENDPOINT, {
      headers: { Accept: "application/json", "User-Agent": "NEKOHUB/1.0" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return dates;
    const root = record(await response.json());
    const data = record(root?.data);
    const itemGroups = record(data?.items);
    const items = Array.isArray(itemGroups?.br) ? itemGroups.br : [];
    for (const value of items) {
      const item = record(value);
      if (!item) continue;
      const added = firstText(item.added);
      if (!added || Number.isNaN(Date.parse(added))) continue;
      const id = firstText(item.id, item.cosmeticId);
      const name = firstText(item.name);
      if (id) {
        dates.set(`id:${identity(id)}`, added);
        const suffix = id.includes("_") ? id.slice(id.indexOf("_") + 1) : id;
        dates.set(`id:${identity(suffix)}`, added);
      }
      if (name) dates.set(`name:${identity(name)}`, added);
    }
  } catch {
    // The main cosmetic catalog remains available when the optional date feed is down.
  }
  return dates;
}
function mapCosmetic(value: unknown): CosmeticModel | null {
  const item = record(value);
  if (!item) return null;
  const externalId = firstText(item.externalId, item.id, item.cosmeticId, item.slug);
  const name = firstText(item.name, item.displayName, item.title);
  const type = category(firstText(item.type, item.itemType, item.category, item.cosmeticType));
  const icon = externalId && hasNoPicture(externalId) ? MISSING_PICTURE : imageUrl(item);
  if (!externalId || !name || !type || !icon) return null;

  const unrated = item.unrated === true;
  const itemRarity = unrated ? "Common" : rarity(item);
  const series = firstText(item.series, item.seriesName) ?? null;
  const set = firstText(item.set, item.setName, item.collection) ?? null;
  const rarityObject = record(item.rarity);
  const colors = record(item.colors) ?? record(item.backgrounds);
  const backgroundColor = safeColor(
    item.backgroundColor ?? item.background ?? item.bgColor ?? item.rarityColor
    ?? rarityObject?.color ?? rarityObject?.backgroundColor ?? colors?.background ?? colors?.primary,
  ) ?? rarityColors[itemRarity];
  const dateCandidates = [item.added, item.addedAt, item.dateAdded, item.releaseDate, item.releasedAt, item.createdAt, item.firstSeen, item.updatedAt, record(item.introduction)?.date, record(item.introduction)?.text];
  const timestamps = dateCandidates.map((candidate) => {
    if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate < 100_000_000_000 ? candidate * 1000 : candidate;
    const candidateRecord = record(candidate);
    const value = firstText(candidate, candidateRecord?.date, candidateRecord?.value, candidateRecord?.timestamp);
    if (!value) return undefined;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }).filter((timestamp): timestamp is number => timestamp !== undefined);
  const introduction = record(item.introduction);
  const chapter = Number(introduction?.chapter);
  const season = Number(introduction?.season);
  const introducedOrder = Number.isFinite(chapter) && Number.isFinite(season) ? chapter * 100 + season : undefined;
  const updatedAt = new Date(timestamps[0] ?? 0).toISOString();
  const description = firstText(item.description, item.desc, item.subtitle) ?? "Fortnite cosmetic";
  const rawTags = Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string") : [];

  return {
    id: canonicalId(externalId), externalId, name, type, rarity: itemRarity, ...(unrated ? { unrated } : {}), series, set,
    description, price: typeof item.price === "number" ? item.price : 0,
    imageUrl: icon, backgroundColor,
    tags: [...new Set([type, unrated ? null : itemRarity, series, set, ...rawTags].filter((tag): tag is string => Boolean(tag)))],
    introduced: (firstText(item.introduced, item.introduction, item.season) ?? "Unknown").replace(/^Introduced in /, "").replace(/\.$/, ""),
    sourceVersion: "fortnite-live", updatedAt, introducedOrder, ...(timestamps.length ? { addedAt: updatedAt } : {}),
  };
}

/** Styles you can really choose between: named, pictured, and more than one of them. */
function mapStyles(value: unknown): StyleGroup[] {
  const variants = record(value)?.variants;
  if (!Array.isArray(variants)) return [];
  return variants.map((entry) => {
    const variant = record(entry);
    const name = firstText(variant?.name, variant?.type) ?? "Style";
    const options = (Array.isArray(variant?.options) ? variant.options : []).flatMap((candidate: unknown) => {
      const option = record(candidate);
      const label = text(option?.name);
      const image = text(option?.image);
      return label && image && /^https:\/\//i.test(image) ? [{ name: label, imageUrl: image }] : [];
    });
    return { name: name[0].toUpperCase() + name.slice(1).toLowerCase(), options };
  }).filter(({ options }) => options.length > 1);
}

/** The full feed keeps each category in its own list with its own type codes. This puts them in one list with our names. */
function allCategories(data: Raw): unknown[] {
  const list = (key: string) => (Array.isArray(data[key]) ? data[key] as unknown[] : []).map(record).filter((item): item is Raw => item !== undefined);
  const isReal = (item: Raw) => !STAND_INS.has(text(item.name)?.toLowerCase() ?? "null");
  const code = (item: Raw) => text(record(item.type)?.value) ?? "";
  const br = list("br").flatMap((item) => {
    const type = BR_TYPES[code(item)];
    return !type ? item : isReal(item) ? { ...item, type } : [];
  });
  const others = Object.entries(OTHER_TYPES).flatMap(([key, types]) => list(key).flatMap((item) => {
    const type = types[code(item)];
    return type && isReal(item) ? { ...item, type, unrated: !item.rarity } : [];
  }));
  const tracks = list("tracks").map((track) => ({ id: track.id, name: track.title, description: `By ${text(track.artist) ?? "an unknown artist"}`, type: "Jam Track", icon: track.albumArt, added: track.added, unrated: true }));
  return [...br, ...others, ...tracks];
}

function findItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = record(payload);
  if (!root) return [];
  const data = root.data;
  if (Array.isArray(data)) return data;
  const nested = record(data);
  if (nested && Array.isArray(nested.br) && Array.isArray(nested.tracks)) return allCategories(nested);
  for (const key of ["cosmetics", "items", "results", "br"]) {
    if (Array.isArray(root[key])) return root[key] as unknown[];
    if (nested && Array.isArray(nested[key])) return nested[key] as unknown[];
  }
  return [];
}

type Catalog = { cosmetics: CosmeticModel[]; styles: Map<string, StyleGroup[]> };
let cache: Catalog & { expiresAt: number } | undefined;

async function download(endpoint: string): Promise<Catalog> {
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json", "Accept-Encoding": "gzip", "User-Agent": "NEKOHUB/1.0" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`${endpoint} returned ${response.status}`);
  const payload: unknown = await response.json();
  const found = findItems(payload);
  const needsDates = found.every((value) => !record(value)?.added);
  const recentDates = needsDates ? await getRecentAddedDates() : new Map<string, string>();
  const ids = new Set<string>();
  const cosmetics: CosmeticModel[] = [];
  const styles: Catalog["styles"] = new Map();
  for (const value of found) {
    const item = mapCosmetic(value);
    if (!item) continue;
    if (ids.has(item.id)) item.id = `${item.id.slice(0, 25)}${shortHash(item.externalId)}`;
    if (ids.has(item.id)) continue;
    ids.add(item.id);
    const groups = mapStyles(value);
    if (groups.length) styles.set(item.id, groups);
    const suffix = item.externalId.includes("_") ? item.externalId.slice(item.externalId.indexOf("_") + 1) : item.externalId;
    const addedAt = recentDates.get(`id:${identity(item.externalId)}`) ?? recentDates.get(`id:${identity(suffix)}`) ?? recentDates.get(`name:${identity(item.name)}`);
    cosmetics.push(addedAt ? { ...item, addedAt } : item);
  }
  if (!cosmetics.length) throw new Error(`${endpoint} returned no usable cosmetics`);
  return { cosmetics, styles };
}

function shortHash(value: string) {
  let hash = 0;
  for (const character of value) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return hash.toString(36).padStart(7, "0");
}

export async function getLiveCosmetics() {
  if (cache && cache.expiresAt > Date.now()) return cache.cosmetics;
  let failure: unknown;
  for (const endpoint of SOURCES) {
    try {
      const catalog = await download(endpoint);
      cache = { expiresAt: Date.now() + CACHE_TTL_MS, ...catalog };
      return catalog.cosmetics;
    } catch (error) {
      failure = error;
    }
  }
  // An older live copy beats sample data.
  if (cache) return cache.cosmetics;
  throw failure;
}

export async function getStyles(id: string): Promise<StyleGroup[]> {
  await getLiveCosmetics();
  return cache?.styles.get(id) ?? [];
}
