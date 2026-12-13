# Structured Data (schema.org JSON-LD) — GYMBOXX Reloaded

Implementation date: 2026-12-13 · Implemented in `web/lib/structuredData.ts`,
rendered by `web/components/site/StructuredData.tsx` (a server component; no
browser script is sent).

---

## Design rules applied

1. **Verified data only.** Every value comes from the site's own business record
   in MongoDB (`content.site`) or from the page being rendered. Nothing is
   guessed.
2. **Absent facts stay absent.** If the site does not state it, the property is
   omitted — not filled with a plausible value.
3. **One `@graph` per page.** No duplicate or conflicting node for the same
   entity; each node carries a stable `@id` so the gym, the site and the page
   reference each other instead of repeating themselves.
4. **No private data.** No session, user, enquiry, IP hash, internal id or API
   URL is ever serialised.
5. **No review or rating markup.** Google's guidelines require reviews and
   ratings to be genuine and visible; the site has no approved-review feed
   exposed to the public payload, so `Review`/`AggregateRating` are deliberately
   not implemented (see "Add later" below).

## What is emitted

| Page | `@graph` nodes |
| --- | --- |
| `/` | `ExerciseGym` (`#gym`) + `WebSite` (`#website`) + `WebPage` |
| `/about` | `BreadcrumbList` + `AboutPage` (`WebPage` subtype) |
| `/memberships` | `BreadcrumbList` + `WebPage` |

### `ExerciseGym` (`/` only)

`ExerciseGym` is a subtype of `SportsActivityLocation` → `LocalBusiness` →
`Organization`, so one node carries the business identity.

| Property | Value source |
| --- | --- |
| `@id` | `<origin>/#gym` |
| `name` | business name ("GYMBOXX Reloaded") |
| `url` | `<origin>/` |
| `description` | the site's own description |
| `slogan` | the verified tagline ("Gym in Okhla, New Delhi") |
| `logo`, `image` | `<origin>/assets/icons/icon-512.png` (existing brand asset) |
| `telephone` | the verified phone number, exactly as stored |
| `address` | `PostalAddress` — the full verified address string as `streetAddress`, `addressLocality` from the verified location, `addressRegion: "Delhi"`, `postalCode` extracted from the verified address, `addressCountry: "IN"` |
| `areaServed` | the verified location string |

`addressRegion`, `postalCode` and `addressCountry` are **derived** from the
verified address string, not new facts: the pin code is the 6-digit group in the
stored address, and the region/country are the country that address belongs to.
If the gym disputes any of them, edit `exerciseGymSchema()` — one place.

### Deliberately omitted (and why)

| Property | Reason |
| --- | --- |
| `openingHoursSpecification` | the site's `hours` field is empty — hours are not published |
| `geo` | no verified coordinates anywhere in the content |
| `priceRange` | prices live in the admin panel; not verified as a public marketing claim |
| `aggregateRating` / `review` | no public approved-review feed; fake markup is a policy violation |
| `sameAs` | Instagram/YouTube fields in the record are empty |
| `email` | the record's email field is empty |
| `hasOfferCatalog` | would require verified prices/URLs |

## Verification performed

- All three pages parse their JSON-LD with zero errors (checked in a real browser
  by reading `script[type="application/ld+json"]` and `JSON.parse`ing it).
- Node types confirmed in rendered HTML: `ExerciseGym, WebSite, WebPage` on `/`;
  `BreadcrumbList, WebPage` on `/about`; `BreadcrumbList, WebPage` on
  `/memberships`.
- No forbidden private field (password, jwt, mongodb, api key, secret, token
  version, `_id`, ip hash, email) appears in the emitted markup.
- Rich-Results Test: **not run** (requires a live public URL; see
  `DEPLOYMENT_SEO_CHECKLIST.md`). Run it on the production URLs before
  submission, not on localhost.

## Add later (only when the data exists)

| Property | Precondition |
| --- | --- |
| `openingHoursSpecification` | hours entered in the admin panel |
| `geo` | verified coordinates supplied |
| `priceRange` | verified price range supplied |
| `Review` / `AggregateRating` | an approved-review feed exposed to the public payload **and** rendered on the page, with no incentive or invented text |
| `sameAs` | social URLs filled in the site record |
| `Person` for trainers | trainer profiles published with verified credentials |