/* ---------------------------------------------------------------------------
   SEO helpers.

   One place decides what the public URL of this site is, so metadata,
   canonical links, robots.txt, the sitemap and the JSON-LD all agree. Values
   come from the environment — nothing here assumes a host:

     SITE_URL                       the authoritative public origin
     VERCEL_PROJECT_PRODUCTION_URL  set by Vercel for the production domain
     VERCEL_URL                     set by Vercel for the current deployment
     localhost:3000                 local development only

   Everything is evaluated on the server: the browser bundle never needs these.
   --------------------------------------------------------------------------- */

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const vercelOrigin = (host?: string) => (host ? `https://${stripTrailingSlash(host)}` : '');

/**
 * The public origin of this deployment, in priority order. `SITE_URL` always
 * wins, because it is the domain a canonical URL must point at; the Vercel
 * hosts are used so a canonical is never `localhost` in a real deployment.
 */
export function siteOrigin(): string {
  const explicit = stripTrailingSlash((process.env.SITE_URL || '').trim());
  if (explicit) return explicit;

  const production = vercelOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (production) return production;

  const deployment = vercelOrigin(process.env.VERCEL_URL);
  if (deployment) return deployment;

  return 'http://localhost:3000';
}

/** An absolute URL for a public path, from the resolved public origin. */
export function absoluteUrl(path = '/'): string {
  return new URL(path, `${siteOrigin()}/`).toString();
}

/* -------------------------------------------------------------- brand copy */

/*
  The brand facts every public page and the generated Open Graph card share.
  They are the same words `app/layout.tsx` has always published, kept in one
  module so a title, a description and a card can never drift apart. Editing
  them here changes only metadata, never the visible design.
*/

export const BRAND = 'GYMBOXX Reloaded';

export const HOME_TITLE = 'GYMBOXX Reloaded — Premium Gym in Okhla';

export const HOME_DESCRIPTION =
  'GYMBOXX Reloaded is a premium training floor in Okhla, New Delhi. Strength, free weights, functional training, cardio and personal training — built around the work nobody sees.';

/* ------------------------------------------------------------------ previews */

/**
 * True on a Vercel preview deployment. A preview URL must never compete with
 * the production page for indexation, so metadata switches to noindex there.
 * Local development and a production deployment stay indexable.
 */
export function isPreviewDeployment(): boolean {
  if (!process.env.VERCEL) return false;
  return process.env.VERCEL_ENV !== 'production';
}