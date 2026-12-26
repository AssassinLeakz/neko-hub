import { getLiveNews } from "../../../../lib/api/news";
import { sharedCache } from "../../../../lib/api/cdn";

export async function GET() {
  try {
    const data = await getLiveNews();
    return Response.json({ success: true, data, meta: { source: "fortnite-api", updatedAt: new Date().toISOString(), total: data.length } }, { headers: { "Cache-Control": "public, max-age=60", ...sharedCache(300) } });
  } catch (error) {
    console.error("Fortnite news unavailable", error);
    return Response.json({ success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Fortnite news is temporarily unavailable." }, data: [] }, { status: 503 });
  }
}
