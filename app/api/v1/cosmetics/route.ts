import { cosmetics as fallbackCosmetics } from "../../../../lib/api/mock-data";
import { getLiveCosmetics } from "../../../../lib/api/fortnite";
import { sharedCache } from "../../../../lib/api/cdn";
import { CosmeticListQuery } from "../../../../lib/contracts";

function requestMeta() {
  return {
    requestId: crypto.randomUUID(),
    correlationId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    schemaVersion: "1.0.0",
    service: "cosmetics",
  } as const;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = CosmeticListQuery.safeParse(Object.fromEntries(url.searchParams));
  const meta = requestMeta();
  if (!parsed.success) {
    return Response.json(
      { success: false, error: { code: "VALIDATION_FAILED", message: "Invalid cosmetic query.", details: parsed.error.flatten() }, meta },
      { status: 422 },
    );
  }

  let source: "fn-api" | "fallback" = "fn-api";
  let cosmetics;
  try {
    cosmetics = await getLiveCosmetics();
  } catch (error) {
    source = "fallback";
    cosmetics = fallbackCosmetics;
    console.error("Fortnite cosmetics stream unavailable; using fallback data.", error);
  }

  const { q, rarity, sort, page, pageSize } = parsed.data;
  const term = q.toLowerCase();
  const filtered = cosmetics.filter((item) =>
    (!term || `${item.name} ${item.description} ${item.type} ${item.rarity} ${item.tags.join(" ")}`.toLowerCase().includes(term))
    && (!rarity || item.rarity === rarity),
  );
  if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "name_desc") filtered.sort((a, b) => b.name.localeCompare(a.name));
  if (sort === "price") filtered.sort((a, b) => b.price - a.price);
  if (sort === "newest") filtered.sort((a, b) => {
    const aAdded = a.addedAt ? Date.parse(a.addedAt) : 0;
    const bAdded = b.addedAt ? Date.parse(b.addedAt) : 0;
    if (aAdded !== bAdded) return bAdded - aAdded;
    const seasonOrder = (b.introducedOrder ?? -1) - (a.introducedOrder ?? -1);
    return seasonOrder || a.name.localeCompare(b.name);
  });
  const start = (page - 1) * pageSize;

  return Response.json({
    success: true,
    data: filtered.slice(start, start + pageSize),
    meta: { ...meta, page, pageSize, total: filtered.length, source },
  }, { headers: { "Cache-Control": "public, max-age=60", ...(source === "fallback" ? {} : sharedCache(900, ["q", "rarity", "sort", "page", "pageSize"])) } });
}


