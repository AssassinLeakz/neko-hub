const ENDPOINT = "https://itemshop.gg/api/v1/shop/fortnite";
const STORE = "https://www.fortnite.com/item-shop/";

type Feed = { data?: { sections?: Array<{ items?: Array<{ name?: string; type?: string; price?: { amount?: number | null }; sourceUrl?: string }> }> } };
type Wanted = { name: string; price: number | null; isTrack: boolean };

const plain = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const keyOf = ({ name, price, isTrack }: Wanted) => `${isTrack ? "track" : "item"}|${price}|${plain(name)}`;

/**
 * Finds each offer's own page on fortnite.com. The main shop feed has no page addresses, so they come from itemshop.gg,
 * whose terms ask for a visible "Data from itemshop.gg" link wherever they are used.
 * Offers are matched on name and price. The page address is checked too, because the two feeds name a few offers differently.
 * The shop works without this, so a failure only means the button opens the shop's front page.
 */
export async function getStoreLinks(): Promise<(offer: Wanted) => string | null> {
  const links = new Map<string, string | null>();
  try {
    const response = await fetch(ENDPOINT, { headers: { Accept: "application/json", "User-Agent": "shop-client/1.0" }, signal: AbortSignal.timeout(6_000) });
    if (!response.ok) throw new Error(`Link feed returned ${response.status}`);
    const { data } = await response.json() as Feed;
    for (const item of data?.sections?.flatMap((section) => section.items ?? []) ?? []) {
      const url = item.sourceUrl;
      if (!url?.startsWith(STORE)) continue;
      const slug = url.slice(url.lastIndexOf("/") + 1).replace(/-[\da-f]{8}$/, "");
      const offer = { price: item.price?.amount ?? null, isTrack: item.type?.startsWith("Jam Track") ?? false };
      for (const key of new Set([keyOf({ ...offer, name: item.name ?? "" }), keyOf({ ...offer, name: slug })])) {
        // Two pages for one key means we can't tell which is right, so neither is used.
        links.set(key, links.has(key) && links.get(key) !== url ? null : url);
      }
    }
  } catch (error) {
    console.error("Fortnite store links unavailable", error);
  }
  return (offer) => links.get(keyOf(offer)) ?? null;
}
