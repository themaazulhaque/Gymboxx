# Deployment SEO Checklist — GYMBOXX Reloaded

Complete in order. Each item is verifiable with a browser or `curl`; nothing
here requires a code change.

## A. Vercel (front end) — settings

1. Root directory = `web` (already required for the build).
2. `SITE_URL` = the public site origin, e.g. `https://gymboxx.vercel.app`
   (no trailing slash). **This is the value every canonical URL, robots.txt
   line, sitemap entry and JSON-LD `@id` uses.**
3. `API_ORIGIN` = the public Render API origin (already required by the build).
4. Redeploy after changing them — `SITE_URL` is server-side and is read at
   render time, but a fresh deploy avoids stale prerendered output.
5. Confirm the production deployment reports `VERCEL_ENV=production` (previews
   render `noindex` by design, which is correct).

## B. Render (API)

1. `PUBLIC_URL` = the Render service URL (only needed if a custom domain sits in
   front; Render otherwise provides `RENDER_EXTERNAL_URL`).
2. `CORS_ORIGIN` = the Vercel origin(s).
3. `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_*` — see `docs/DEPLOYMENT.md`.

The API is **not** a crawl target: it serves `/api/*` and `/socket.io/*`, and the
front end disallows both in robots.txt.

## C. Verify on the live site (each with `curl -s <url> | head` or View Source)

| Check | Expected |
| --- | --- |
| `https://<site>/robots.txt` | `Allow: /`, `Disallow: /admin`, `/api/`, `/socket.io/`, `/offline`, and `Sitemap: https://<site>/sitemap.xml` |
| `https://<site>/sitemap.xml` | exactly `/`, `/about`, `/memberships`, all absolute `https://` — no admin, no `/offline`, no api |
| `https://<site>/` | `<link rel="canonical" href="https://<site>/">`, one `<h1>`, one JSON-LD block starting `ExerciseGym` |
| `https://<site>/about` | canonical `/about`, one `<h1>`, `AboutPage` node |
| `https://<site>/memberships` | canonical `/memberships`, one `<h1>`, `WebPage` + `BreadcrumbList` |
| Any page | `og:image` starts with `https://<site>/opengraph-image` and returns `200 image/png` |
| `https://<site>/admin/login` | `<meta name="robots" content="noindex, nofollow">` |
| Any URL | no `http://localhost` anywhere in the served HTML |
| HTTPS | no mixed content; canonical, sitemap and og:image all `https://` |

## D. Structured-data validation

1. Google Rich Results Test — test `https://<site>/`, `/about`, `/memberships`
   one at a time.
2. Schema Markup Validator (validator.schema.org) — same three URLs.
3. Expected: valid `ExerciseGym`/`WebSite`/`WebPage`/`BreadcrumbList` with no
   errors and no warnings about missing critical fields.

## E. Social preview

1. Share the production URL in a Slack/WhatsApp/Discord draft (or use
   metatags.io / opengraph.xyz). Expected: 1200×630 GYMBOXX card, brand name,
   "Gym in Okhla, New Delhi", services line.
2. X/Twitter card validator (requires an approved account — optional).

## F. Search-engine submission — do not do without explicit authorisation

This document does **not** submit anything. Submission is a manual, authorised
step; see `POST_DEPLOYMENT_SEO_PLAN.md`.

## G. Local SEO (requires business-owner action)

- Google Business Profile for the gym at the verified address (phone, hours,
  category: gym/fitness centre). Not something this repository can do.
- Keep the GBP website URL identical to `SITE_URL`.
- Hours/geo are intentionally absent from structured data until the business
  supplies them (`STRUCTURED_DATA.md`).