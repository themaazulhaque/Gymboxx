import type { SitePayload } from './types';

/* Server-side origin of the API. The browser never uses this — it calls
   `/api/*` on the Next.js origin, which is rewritten to the API in
   `next.config.mjs`.

   `API_ORIGIN` is the one deployment setting: the same value feeds the
   rewrites, so the server render and the proxy always agree. On Vercel a
   missing value already stops the build (see next.config.mjs); locally it
   falls back to the historical :4000. */
export const API_ORIGIN = (process.env.API_ORIGIN || 'http://localhost:4000').replace(/\/+$/, '');

/**
 * Fetches the full public site payload from the API.
 *
 * `no-store` is deliberate: every public page reads live from MongoDB, so an
 * edit in the admin panel shows on the site on the next request. No stale
 * cache, no rebuild step.
 */
export async function getSiteData(): Promise<SitePayload> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/site`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });

    if (!res.ok) throw new Error(`API responded ${res.status}`);
    const data = await res.json();
    return data as SitePayload;
  } catch (error) {
    console.error('[site] could not reach the API:', (error as Error).message);
    throw error;
  }
}
