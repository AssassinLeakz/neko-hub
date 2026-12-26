import { z } from "zod";
import { CanonicalId } from "./common";

/** One thing inside an offer. Cars, shoes, loading screens and songs only appear here, not in the cosmetics list. */
export const ShopPart = z.object({ name: z.string(), type: z.string(), description: z.string(), rarity: z.string().nullable(), imageUrl: z.string(), thumbUrl: z.string() });
export const ShopEntry = z.object({
  id: z.string(), name: z.string(), kind: z.enum(["Cosmetic", "Bundle", "Jam Track", "Car or instrument"]), imageUrl: z.string(),
  subtitle: z.string(), rarity: z.string().nullable(), section: z.string(),
  price: z.number().int().nonnegative().nullable(), regularPrice: z.number().int().nonnegative().nullable(),
  banner: z.string().nullable(), giftable: z.boolean(), leavesAt: z.string().nullable(),
  colors: z.array(z.string().nullable()), contains: z.array(ShopPart), cosmeticIds: z.array(CanonicalId),
  /** The offer's own page on fortnite.com, when we know it. */
  storeUrl: z.string().url().nullable(),
  /** How many columns the offer takes in the game's own shop, 1 to 4. */
  size: z.number().int().min(1).max(4), hasStyles: z.boolean(),
});
export const Shop = z.object({ date: z.string(), resetsAt: z.string().datetime(), entries: z.array(ShopEntry) });
export type ShopPart = z.infer<typeof ShopPart>;
export type ShopEntry = z.infer<typeof ShopEntry>;
export type ShopModel = z.infer<typeof Shop>;
