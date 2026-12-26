import { getStyles } from "../../../../../lib/api/fortnite";
import { sharedCache } from "../../../../../lib/api/cdn";
import { CanonicalId } from "../../../../../lib/contracts";

/** The in-game styles of one cosmetic. They're left out of the list because they would make it much larger. */
export async function GET(request: Request) {
  const id = CanonicalId.safeParse(decodeURIComponent(new URL(request.url).pathname.split("/").filter(Boolean).at(-1) ?? ""));
  if (!id.success) return Response.json({ success: false, error: { code: "VALIDATION_FAILED", message: "Invalid cosmetic id." } }, { status: 422 });
  try {
    return Response.json({ success: true, data: { styles: await getStyles(id.data) } }, { headers: { "Cache-Control": "public, max-age=900", ...sharedCache(900) } });
  } catch (error) {
    console.error("Cosmetic styles unavailable.", error);
    return Response.json({ success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Styles are unavailable right now." } }, { status: 503 });
  }
}
