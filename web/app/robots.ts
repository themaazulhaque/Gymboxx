import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo';

/*
  robots.txt.

  Public pages are open. Private routes are closed here *and* by their own
  `robots: { index: false }` metadata — a disallow line alone does not
  de-index a URL that is already linked.

  Nothing a browser needs to render the site is blocked: CSS, JavaScript,
  fonts, images and the service worker under /assets/*, /_next/* and / are all
  reachable. Only /admin, /api and the offline fallback are off limits.

  The list is static on purpose: it describes the routes that exist in this
  application, so a crawler is never told about a URL that 404s.
*/
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/admin/', '/api/', '/socket.io/', '/offline']
      }
    ],
    /* One canonical sitemap, absolute, from the verified public origin. */
    sitemap: absoluteUrl('/sitemap.xml')
  };
}