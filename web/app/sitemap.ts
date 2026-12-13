import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo';

/*
  sitemap.xml.

  Canonical public URLs only — the four routes that exist and are meant to be
  indexed. What is deliberately absent:

    /admin/*        private panel, noindex in app/admin/layout.tsx
    /admin/login    same
    /offline        noindex fallback page, not a search destination
    /api/*, /socket.io/*   API and realtime endpoints, not pages
    /_next/*, /assets/*    build output and media

  `lastModified` is omitted: every page is rendered from live database content,
  so there is no reliable per-route modification date to report, and a guessed
  timestamp is worse than none. Google ignores `changefreq`/`priority`; they are
  left out for the same reason.

  Content is dynamic, but no database record is its own public URL — gallery,
  reviews, trainers, memberships and offers all live inside these pages — so
  there are no additional URLs to list, and nothing private can leak here.
*/
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/') },
    { url: absoluteUrl('/about') },
    { url: absoluteUrl('/memberships') }
  ];
}