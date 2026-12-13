# Technical SEO — GYMBOXX Reloaded

Implementation date: 2026-12-13 · Next.js App Router (version as installed in
`web/`), file-convention APIs read from the installed Next docs
(`node_modules/next/dist/docs/app/api-reference/file-conventions/metadata/`).

---

## 1. Public origin — `web/lib/seo.ts`

One module decides the public URL used by metadata, canonical links, robots.txt,
the sitemap and JSON-LD.

Resolution order (all server-side; nothing reaches the browser bundle):

1. `SITE_URL` — the authoritative public origin, always wins
2. `VERCEL_PROJECT_PRODUCTION_URL` — Vercel's production host
3. `VERCEL_URL` — Vercel's current deployment host
4. `http://localhost:3000` — local development only

`isPreviewDeployment()` returns true when `VERCEL` is set and
`VERCEL_ENV !== 'production'`, which makes every public page `noindex` on a
preview deployment.

Unit-tested combinations (all OK):

| Environment | `siteOrigin()` |
| --- | --- |
| `SITE_URL=https://gymboxx.example` | `https://gymboxx.example` |
| `SITE_URL=https://gymboxx.example/`, `VERCEL_URL=preview.vercel.app` | `https://gymboxx.example` (trailing slash stripped, explicit wins) |
| `VERCEL_PROJECT_PRODUCTION_URL=gymboxx.vercel.app` | `https://gymboxx.vercel.app` |
| `VERCEL_URL=abc.vercel.app` | `https://abc.vercel.app` |
| (none) | `http://localhost:3000` |

| Environment | `isPreviewDeployment()` |
| --- | --- |
| `VERCEL=1, VERCEL_ENV=production` | false |
| `VERCEL=1, VERCEL_ENV=preview` | true |
| `VERCEL=1` (no `VERCEL_ENV`) | true |
| (none) | false |

## 2. Metadata

Root layout (`web/app/layout.tsx`):

- `metadataBase` = resolved public origin — never hardcoded localhost.
- `title.default` + `title.template '%s — GYMBOXX Reloaded'` (existing behaviour
  preserved).
- `description` unchanged from the original.
- `keywords` added: brand + locality + the services the site names. No invented
  terms.
- `alternates.canonical: '/'`.
- `robots`: index/follow with `googleBot` `max-image-preview: large`; `noindex`
  on preview deployments.
- `openGraph` (type, siteName, locale `en_IN`, url, title, description) and
  `twitter.card: summary_large_image`. **`openGraph.images` is deliberately not
  set** — page metadata overrides the file convention, so omitting it lets
  `app/opengraph-image.tsx` provide the card for every public page.
- Brand facts (`BRAND`, `HOME_TITLE`, `HOME_DESCRIPTION`) live in `lib/seo.ts`
  and are shared by layout, home page and the OG card so they cannot drift.

Per-page metadata (all three public pages): unique `title`, unique
`description`, `alternates.canonical`, `openGraph` title/description/url, and an
explicit `openGraph.url`. `twitter` is left to the layout so every page keeps
`summary_large_image`.

Rendered result (verified in the browser, dev origin):

| Page | Canonical | robots | og:image | twitter:card | H1 |
| --- | --- | --- | --- | --- | --- |
| `/` | `/` | index, follow | `/opengraph-image?…` (absolute) | summary_large_image | 1 |
| `/about` | `/about` | index, follow | same card | summary_large_image | 1 |
| `/memberships` | `/memberships` | index, follow | same card | summary_large_image | 1 |

## 3. Heading fix (non-destructive)

`/memberships` had no H1. `components/site/Bits.tsx`'s `SplitHeading` gained an
optional `as` prop (default `'h2'`, so every existing call site is unchanged and
styling is class-driven). The memberships intro heading now renders `as="h1"`.

Verified: computed `fontSize 106.56px`, `fontWeight 650`, `letterSpacing`,
`lineHeight` and the `Archivo` family are identical to the same `.h2--xl`
heading on `/` and `/about` — the tag change is visually inert.

## 4. robots.txt — `web/app/robots.ts`

```
User-Agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /api/
Disallow: /socket.io/
Disallow: /offline

Sitemap: <origin>/sitemap.xml
```

Public CSS/JS/fonts/images (`/assets/*`, `_next/*`, `/`) are **not** blocked, so
rendering is unaffected. Private routes are closed here *and* by their own
`noindex` metadata (a disallow line alone does not de-index an already-linked
URL). Generated at request time from the same origin helper, so the Sitemap line
is always absolute and never localhost in a real deployment.

## 5. sitemap.xml — `web/app/sitemap.ts`

Exactly three canonical public URLs: `/`, `/about`, `/memberships`.

Excluded by design: `/admin/*` and `/admin/login`, `/offline`, `/api/*`,
`/socket.io/*`, `_next/*`, `/assets/*`, and any non-existent route.

`lastModified` is **omitted on purpose**: every page renders from live database
content, so there is no reliable per-URL modification date, and a fabricated
timestamp is worse than none. `changefreq`/`priority` are also omitted (ignored
by Google).

No database record has its own public URL (gallery, reviews, trainers,
memberships and offers all live inside these pages), so nothing private can leak
into the sitemap and there is nothing dynamic to add.

## 6. Open Graph card — `web/app/opengraph-image.tsx`

1200×630 PNG generated at build time (verified: `200 image/png`, 69,574 bytes).

Built only from assets that already ship with the project:

- `public/assets/icons/icon-512.png` (existing brand mark, inlined as a data URI
  because `next/og` requires an absolute image source)
- design-system colours from `main.css`: ink `#07141d`, lime `#c9f24f`,
  bone `#f0ede4`
- `Geist-Regular.ttf` bundled with Next — **no new dependency, no new font
  download**

Text on the card is the brand fact set already published in `layout.tsx`
(name, locality, the services named on the home page). If the admin changes
those in the panel, update the strings in `app/opengraph-image.tsx` — noted in
`STRUCTURED_DATA.md`.

## 7. Performance notes

- No client-side JavaScript was added. `StructuredData` renders a static
  `<script type="application/ld+json">` from a server component; `lib/seo.ts` and
  `lib/structuredData.ts` are server-only.
- No page became a client component; `/`, `/about`, `/memberships` remain
  dynamic server-rendered as before.
- No blocking external request was added to rendering. The OG image is generated
  at build time, and robots/sitemap read only the environment.
- Nothing is cached publicly: no API response, no authenticated page, and the
  service-worker rules are untouched.
- Existing image behaviour is unchanged (`SmartImage`, gallery, social grid);
  no image was renamed, re-compressed or replaced, and no Cloudinary URL
  recorded in MongoDB was touched.