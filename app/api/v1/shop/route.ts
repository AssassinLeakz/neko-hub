import { getLiveShop } from "../../../../lib/api/shop";
import { sharedCache } from "../../../../lib/api/cdn";

export async function GET() {
  const meta = { requestId: crypto.randomUUID(), correlationId: crypto.randomUUID(), timestamp: new Date().toISOString(), schemaVersion: "1.0.0", service: "shop" };
  try {
    const shop = await getLiveShop();
    return Response.json({ success: true, data: shop, meta: { ...meta, source: "fortnite-api", total: shop.entries.length } }, { headers: { "Cache-Control": "public, max-age=60", ...sharedCache(300) } });
  } catch (error) {
    console.error("Fortnite item shop unavailable", error);
    return Response.json({ success: false, error: { code: "SERVICE_UNAVAILABLE", message: "The item shop is temporarily unavailable." }, meta }, { status: 503 });
  }
}
