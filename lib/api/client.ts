import { cosmetics as fallbackCosmetics, initialCollection, session } from "./mock-data";
import type { CollectionModel, CosmeticModel, CosmeticType, ShopEntry, ShopPart, ShopModel, StyleGroup } from "../contracts";

const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));
const meta = (service: string) => ({ requestId: crypto.randomUUID(), correlationId: crypto.randomUUID(), timestamp: new Date().toISOString(), schemaVersion: "1.0.0" as const, service });
// The sample item only exists in the offline data, so a real collection starts empty.
let collection = { ...structuredClone(initialCollection), items: [] as typeof initialCollection.items };

type CosmeticListResponse = {
  success: true;
  data: CosmeticModel[];
  meta: ReturnType<typeof meta> & { page: number; pageSize: number; total: number; source?: "fn-api" | "fortnite-api" | "fallback" };
};
export type NewsModel = { id: string; section: string; title: string; body: string; imageUrl: string; date: string };

export const api = {
  identity: {
    session: async () => {
      await wait(100);
      return { success: true as const, data: session, meta: meta("identity") };
    },
  },
  cosmetics: {
    styles: async (id: string) => {
      const response = await fetch(`/api/v1/cosmetics/${encodeURIComponent(id)}`, { headers: { Accept: "application/json" } });
      return response.ok ? (await response.json() as { data: { styles: StyleGroup[] } }).data.styles : [];
    },
    list: async (input: { q?: string; rarity?: string; page?: number; pageSize?: number; sort?: string } = {}) => {
      const params = new URLSearchParams();
      if (input.q) params.set("q", input.q);
      if (input.rarity && input.rarity !== "All") params.set("rarity", input.rarity);
      if (input.sort) params.set("sort", input.sort);
      params.set("page", String(input.page ?? 1));
      params.set("pageSize", String(Math.min(480, input.pageSize ?? 48)));
      try {
        const response = await fetch(`/api/v1/cosmetics?${params}`, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error(`Cosmetics request failed with ${response.status}`);
        return await response.json() as CosmeticListResponse;
      } catch {
        const q = (input.q ?? "").toLowerCase();
        const data = fallbackCosmetics.filter((item) => !q || `${item.name} ${item.rarity} ${item.tags.join(" ")}`.toLowerCase().includes(q));
        return { success: true as const, data, meta: { ...meta("cosmetics"), page: 1, pageSize: data.length, total: data.length, source: "fallback" as const } };
      }
    },
  },
  news: {
    list: async () => {
      const response = await fetch("/api/v1/news", { headers: { Accept: "application/json" } });
      if (!response.ok) return { success: false as const, data: [] as NewsModel[], meta: { source: "unavailable", total: 0 } };
      return await response.json() as { success: true; data: NewsModel[]; meta: { source: string; updatedAt: string; total: number } };
    },
  },
  shop: {
    get: async () => {
      const response = await fetch("/api/v1/shop", { headers: { Accept: "application/json" } });
      if (!response.ok) return null;
      return (await response.json() as { success: true; data: ShopModel }).data;
    },
  },
  collections: {
    get: async () => {
      await wait(120);
      return { success: true as const, data: structuredClone(collection), meta: meta("collections") };
    },
    mutate: async (cosmeticId: string, action: "own" | "unown" | "favorite" | "unfavorite" | "wishlist" | "unwishlist") => {
      await wait(120);
      const index = collection.items.findIndex((item) => item.cosmeticId === cosmeticId);
      const current = index >= 0 ? collection.items[index] : { cosmeticId, owned: false, favorite: false, wishlist: false, acquiredAt: null, version: 0 };
      const next = { ...current, owned: action === "own" ? true : action === "unown" ? false : current.owned, favorite: action === "favorite" ? true : action === "unfavorite" ? false : current.favorite, wishlist: action === "wishlist" ? true : action === "unwishlist" ? false : current.wishlist, acquiredAt: action === "own" ? new Date().toISOString() : current.acquiredAt, version: current.version + 1 };
      if (index >= 0) collection.items[index] = next; else collection.items.push(next);
      collection = { ...collection, version: collection.version + 1, updatedAt: new Date().toISOString() };
      return { success: true as const, data: structuredClone(collection), meta: meta("collections") };
    },
  },
  search: {
    query: async (raw: string) => {
      const response = await api.cosmetics.list({ q: raw, pageSize: 48 });
      const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
      const results = response.data.map((resource) => ({
        resourceType: "cosmetic" as const,
        resource,
        score: Math.min(1, 0.45 + words.filter((word) => `${resource.name} ${resource.rarity} ${resource.tags.join(" ")}`.toLowerCase().includes(word)).length * 0.18),
        reasons: words.filter((word) => `${resource.name} ${resource.rarity} ${resource.tags.join(" ")}`.toLowerCase().includes(word)).map((word) => `Matches ${word}`),
      }));
      return { success: true as const, data: { intent: { raw, terms: words, colors: words.filter((word) => ["blue", "black", "silver"].includes(word)), ownedOnly: words.includes("owned") }, results, suggestions: ["rare blue outfits", "dark tactical cosmetics", "Marvel outfits"] }, meta: { ...meta("search"), total: results.length } };
    },
  },
};

export type ApiClient = typeof api;
export type { CosmeticModel, CosmeticType, CollectionModel, ShopEntry, ShopPart, ShopModel, StyleGroup };






