import { filterInternalHeaders } from "vinext/server/request-pipeline";
// Made by "npm run build", which Netlify runs before it packs this function.
import app from "../../dist/server/index.js";

/** Renders the pages and answers the API on Netlify. */
export default async function site(request, context) {
  const { pathname } = new URL(request.url);
  // "//example.com" would be read as another website if it were ever used in a redirect.
  if (/^[/\\]{2}/.test(pathname)) return new Response("Not found", { status: 404 });
  try { decodeURIComponent(pathname); } catch { return new Response("Bad request", { status: 400 }); }

  // Visitors must not be able to send the headers vinext uses internally.
  const clean = new Request(request, { headers: filterInternalHeaders(request.headers) });
  const result = await app(clean, { waitUntil: (promise) => context.waitUntil?.(promise) });
  return result ?? new Response("Not found", { status: 404 });
}

export const config = { path: "/*", preferStatic: true };
