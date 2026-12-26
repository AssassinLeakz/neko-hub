/**
 * Lets Netlify keep a live answer and share it between visitors, so the Fortnite data isn't downloaded again for each one.
 * Only `params` make separate copies. Other hosts ignore these headers.
 */
export const sharedCache = (seconds: number, params: string[] = []): Record<string, string> => ({
  "Netlify-CDN-Cache-Control": `public, durable, max-age=${seconds}, stale-while-revalidate=${seconds}`,
  ...(params.length ? { "Netlify-Vary": `query=${params.join("|")}` } : {}),
});
