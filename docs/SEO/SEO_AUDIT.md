# SEO Audit — GYMBOXX Reloaded

Audit date: 2026-12-13 · Auditor: code + rendered-HTML inspection (local dev build)
Scope: `web/` public surface. Backend, admin panel, auth, PWA, uploads and API
contracts were inspected for SEO impact only — none of them were changed.

Method: the running application was inspected as **rendered HTML** (not source
alone), one page at a time, before any edit. That is how the findings below were
confirmed: a metadata export in a component proves nothing until the browser
actually receives it.

---

## 1. Routes found

| Route | Type | Indexable | Notes |
| --- | --- | --- | --- |
| `/` | public, dynamic (`force-dynamic`) | **yes** | home, 36 `<img>`, one H1 |
| `/about` | public, dynamic | **yes** | one H1, 4 `<img>` |
| `/memberships` | public, dynamic | **yes** | passes/prices from MongoDB |
| `/offline` | public, static | **no** | PWA fallback, already `noindex, nofollow` |
| `/admin/*` (12 routes incl. `/admin/login`) | private | **no** | `app/admin/layout.tsx` already sets `noindex, nofollow, nocache` |
| `/api/*`, `/socket.io/*` | API / realtime | **no** | not pages |

No other public or dynamic routes exist, so there is no hidden route to discover.

## 2. Findings before the change (all verified in rendered HTML)

| # | Finding | Detail |
| --- | --- | --- |
| 1 | **No canonical URL anywhere** | Zero `<link rel="canonical">` on `/`, `/about`, `/memberships`. One page, several URL shapes (trailing slash, query, preview hosts), no signal about the preferred one. |
| 2 | **No robots.txt** | `web/public/` contained only `hero-video.mp4`, `manifest.webmanifest`, `sw.js`. |
| 3 | **No sitemap.xml** | nothing to submit to Search Console or for a crawler to find the three public URLs. |
| 4 | **No structured data at all** | no JSON-LD in the entire codebase. The gym is a local business with a verified address and phone numbers — none of it machine-readable. |
| 5 | **OG image was a 640×360 JPEG** | `hero-poster.jpg` (29.8 KB) is the on-page hero frame; at 640×360 it renders small in every social preview, and it is not a share card. |
| 6 | **`/admin/login` inherited the public description** | it became `noindex`, but still carried the marketing og/twitter block. |
| 7 | **Memberships page had no H1** | its first heading was an H2; the document outline started at level two. |
| 8 | **No keyword metadata** | `<meta name="keywords">` absent (minor), and page titles were generic ("Membership", "About"). |
| 9 | **`metadataBase` was a bare `SITE_URL` fallback** | with `SITE_URL` unset the canonical/OG origin silently became `http://localhost:3000`. |

## 3. What was already correct (preserved, not touched)

- `<title>` and unique per-page descriptions existed and were accurate.
- OpenGraph/twitter title, description, image and `twitter:card` rendered correctly.
- `/offline` and `/admin/*` already carried `noindex`.
- Every `<img>` on public pages already had an `alt` attribute (0 without alt,
  home/about/memberships). The gallery uses `alt={item.alt || item.title}`.
- Exactly one H1 on `/` and `/about`; a sane H2→H3 hierarchy otherwise.
- Service-worker cache rules, upload handling, admin auth and every API response
  were never in scope and were not modified.

## 4. What was implemented (see TECHNICAL_SEO.md for the code)

Canonical URLs (all three pages) · `app/robots.ts` · `app/sitemap.ts` ·
JSON-LD (`lib/structuredData.ts`, rendered by `components/site/StructuredData.tsx`) ·
a generated 1200×630 Open Graph card (`app/opengraph-image.tsx`) from existing
brand assets · an H1 on the memberships page (`SplitHeading` gained an optional
`as` prop; style-verified identical to the same heading on other pages) ·
`lib/seo.ts` centralising the public origin · Vercel preview → `noindex`.

## 5. Verification performed

- `npx tsc --noEmit` → exit 0.
- `npx next build` → exit 0, 18/18 routes (including `/robots.txt`, `/sitemap.xml`, `/opengraph-image`).
- Rendered HTML checked per page: title, description, canonical, robots, og:*,
  twitter:card, H1 count, JSON-LD parse — all valid, no console/page errors.
- Origin-resolution and preview-detection logic unit-tested for 5 + 4 environment
  combinations (see TECHNICAL_SEO.md).
- Existing suites re-run unchanged: mobile menu (362/390/768/1440), footer
  phones, offline page + emblem + manifest, admin live-enquiry socket ("Live" with
  a real session), `/health`, `/api/health`, rate-limit 429, mock upload.

## 6. Known limitations / not done

- No live search-engine metric data was available during this audit (web search
  access failed with HTTP 403). Every quantitative figure in
  `KEYWORD_RESEARCH.md` is labelled **unverified** on purpose — nothing was
  invented.
- `SITE_URL` must be set on Vercel (see DEPLOYMENT_SEO_CHECKLIST.md); until then
  the canonical origin is derived from `VERCEL_PROJECT_PRODUCTION_URL`/`VERCEL_URL`.
- Memberships prices are in MongoDB and are intentionally not in metadata or
  structured data (unverified as public marketing claims).
- Review/`AggregateRating` markup is deliberately absent — see
  STRUCTURED_DATA.md for the conditions under which it may be added.