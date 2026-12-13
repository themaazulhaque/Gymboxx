# GYMBOXX RELOADED — website

A fully dynamic gym website: a **Next.js 16 front end** (public site + admin
panel), a **Node.js / Express API**, and **MongoDB** (Mongoose) as the single
source of truth for every word, image and item on the site.

The original static build (`index.html`, `about.html` and the hand-written
`main.css` design system) is preserved as the art direction — the same shell,
palette, typography, film, motion and section rhythm, now fed by the database
instead of by `*-data.js` files.

```
gymbox/
├── web/                     Next.js 16 front end (public site + /admin)
│   ├── app/                 routes: /, /about, /admin/*, error + not-found
│   ├── components/site/     public components (hero, ticker, carousels, modals)
│   ├── components/admin/    admin panel (shell, CRUD manager, content editor)
│   ├── lib/                 API client, shared types
│   └── public/assets/       the untouched design system + all media
├── server/                  Express + MongoDB API
│   ├── src/models/          Mongoose schemas
│   ├── src/routes/          auth, public, site, admin, adminCollections, adminCrud
│   ├── src/middleware/      auth, validation, upload, error handling
│   ├── src/lib/             CRUD factory, activity log, HTML sanitizer
│   └── src/scripts/seed.js  migrates the original content into MongoDB
├── scripts/                 local service launchers + API regression test
├── docs/                    media credits
├── index.html, about.html   the original static build, kept as the art direction
└── README.md
```

These directories are local-only and never committed (see `.gitignore`):
`node_modules/`, `.next/`, `.tooling/` (the bundled MongoDB binaries),
`.data/` (local MongoDB data), `.playwright-cli/`, `output/` (browser QA probes)
and `server/uploads/` (runtime user uploads). `server/.env` holds the real
credentials and is never committed — copy `server/.env.example` and fill it in.

The old root `index.html` / `about.html` / `assets/js/*.js` are no longer used:
`assets/` and `hero-video.mp4` moved into `web/public/`, and every data file the
static site read from now lives in MongoDB.

## Quick start

Three processes, three terminals. Node 20+ required.

```bash
# 1. MongoDB  (local instance, data in .data/mongodb — never committed)
node scripts/start-mongodb.mjs

# 2. API  (Express, http://localhost:4000)
cd server
npm run seed          # first run only — writes content + the admin account
npm start

# 3. Front end  (Next.js, http://localhost:3000)
cd web
npm run dev           # or: npm run build && npm start
```

`scripts/start-mongodb.mjs` resolves `mongod` in this order: the binary named by
`MONGOD_BIN`/`MONGO_BIN`, the bundled copy under `.tooling/` (gitignored, local
install only), then any `mongod` on your `PATH` — so a fresh clone works with
any locally installed MongoDB. A MongoDB Atlas cluster works too: set
`MONGODB_URI` in `server/.env` and skip this step.

Then:

- Public site — <http://localhost:3000/>
- About page — <http://localhost:3000/about>
- Admin panel — <http://localhost:3000/admin> (redirects to `/admin/login`)

### Why the browser never talks to the API directly

`web/next.config.mjs` rewrites `/api/*` and `/uploads/*` to the Express origin.
The browser only ever sees one origin, so the httpOnly session cookie stays
same-site and no CORS configuration is needed in production. `CORS_ORIGIN` in
`server/.env` is only used if the API is called from a different origin during
development.

## Environment

Everything comes from `server/.env`. **No credential is hardcoded anywhere in
the source.**

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Connection string. Local MongoDB now, Atlas later — no code change needed. |
| `PORT` | API port. Render injects its own; the default is 4000. |
| `NODE_ENV` | `development` \| `production`. |
| `TRUST_PROXY` | Proxy hops trusted for the client IP (default 1, correct on Render). |
| `CORS_ORIGIN` | Comma-separated origins allowed to call the API directly. Supports `https://*.vercel.app` for previews. |
| `CORS_ORIGIN_REGEX` | Optional extra origin regexes. |
| `PUBLIC_URL` | Base URL used to build absolute upload paths. Defaults to `RENDER_EXTERNAL_URL` on Render. |
| `SITE_URL` | Public front-end URL (monitoring/docs). |
| `JWT_SECRET` | Signs the session token. A weak or default value stops a production boot. |
| `JWT_EXPIRES_IN` | Session lifetime (default `8h`). |
| `COOKIE_SAMESITE` / `COOKIE_SECURE` / `COOKIE_DOMAIN` / `COOKIE_NAME` | Session cookie policy (defaults suit the same-origin rewrite). |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | The first account, created by `npm run seed`. |
| `MAX_UPLOAD_BYTES` / `MAX_VIDEO_BYTES` / `BODY_LIMIT` | Upload and body ceilings (8 MB / 100 MB / 1 MB). |
| `UPLOAD_DIR` | Working directory for uploads (`/tmp/...` on Render). |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary credentials. Set all three to store uploads in the cloud. |
| `CLOUDINARY_FOLDER` | Folder prefix in the Cloudinary account (default `gymboxx`). |
| `MEDIA_DRIVER` | `auto` (default), `cloudinary` or `mock`. |
| `RATE_LIMIT_*` | Every limiter window and allowance (see `server/.env.example`). |
| `VAPID_*` | Web push keys. Optional; enquiries save without them. |

`web/` reads `API_ORIGIN` (default `http://localhost:4000`) for server-side
fetches and for the `/api/*`, `/uploads/*` and `/socket.io/*` rewrites; the
browser uses those rewrites instead. The admin panel's live enquiry channel is
long-polling on `/socket.io`, so it stays same-origin and the httpOnly session
cookie authorises it — `NEXT_PUBLIC_SOCKET_URL` is only an override for a
one-host deployment. Both are documented in `web/.env.example`.

### Deployment

Vercel (front end) + Render (API) + MongoDB Atlas + Cloudinary. Step-by-step
setup, the exact environment variables, the `/health` endpoint and the
UptimeRobot monitor are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). The
Render service is described by `render.yaml`.

### SEO foundation

Technical SEO (canonical URLs, robots.txt, sitemap, JSON-LD, Open Graph card),
the keyword research and the post-deployment plan live in
[`docs/SEO/`](docs/SEO) — start with `SEO_AUDIT.md`.

### Local development credentials

The seeded account is `admin@gymboxx.example` / `ChangeThis!2026`. **These are
local values only** — they come from `server/.env` and must be rotated before
any deployment. Changing them and re-running `npm run seed` (or creating a new
account as the owner) is the supported path.

## Public API

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/site` | public | The whole public payload in one request: content, offers, trainers, gallery, social, testimonials, equipment, **approved reviews only**. |
| `GET` | `/api/health` | public | Uptime check. |
| `POST` | `/api/public/reviews` | public | Always stored as `pending`. Cannot be approved by the caller. |
| `POST` | `/api/public/enquiries` | public | Membership / coaching / trial requests. |
| `POST` | `/api/public/upload` | public (rate-limited) | Profile photo for a review being submitted. |

## Admin API

Everything below is behind `requireAuth`. Writes additionally require
`requireRole('owner', 'admin', 'editor')`; deletes require `owner` or `admin`.

| Area | Endpoints |
| --- | --- |
| Session | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Dashboard | `GET /api/admin/stats`, `GET /api/admin/activity` |
| Reviews | list (search + status filter), `GET/PATCH/DELETE /:id`, `POST /:id/status` |
| Enquiries | list, `PATCH /:id`, `DELETE /:id` |
| Collections | CRUD for `trainers`, `gallery`, `social`, `testimonials`, `equipment`, `offers` |
| Content | `GET /api/admin/content`, `PUT /api/admin/content` (deep-merged) |
| Accounts | `GET /api/admin/users` (owner/admin) |
| Uploads | `POST /api/upload` → `/uploads/<file>` |

`POST /api/auth/setup` exists for first-run bootstrapping only and permanently
closes once one account exists — staff are never created by guessing endpoints.

## Admin panel

`/admin` — sign in, then:

- **Dashboard** — live counts (reviews by status, trainers, enquiries, gallery,
  social) and the recent-activity log.
- **Reviews** — filter by status, search, approve / reject / return to pending,
  edit any field, delete. Approving is the only thing that publishes a review.
- **Enquiries** — status, team notes, delete.
- **Trainers** — full profile CRUD with focus tags and fact rows.
- **Gallery** — frames, captions, descriptions, order.
- **Equipment** — the seven-slot mosaic.
- **Social & testimonials** — Reels / films and the About-page slots, with real
  link fields that stay empty until the gym supplies them.
- **Ticker** — the announcement strip.
- **Website copy** — every heading, standfirst and paragraph on both pages.
- **Account** — change password, list accounts, sign out.

Editing content in the panel changes the public site immediately: the public
pages read with `cache: 'no-store'`, so there is no rebuild or cache purge step.

### What the panel will not do

- It never invents a trainer name, a business statistic, a price or a social
  URL. Empty fields stay visibly empty (“link to be added”).
- A review submitted from the public site stays invisible until an
  administrator approves it. The API filters this server-side.
- There is no fake success message, no optimistic UI that claims a write it
  did not make, and no authentication theatre: every button calls a real
  endpoint and reports what actually happened.

## Design system

Unchanged from the original build — see `web/public/assets/css/main.css`.

- Palette sampled from the hero film: ink `#07141d`, cobalt `#2f77b2` /
  `#175478`, lime `#c9f24f`, bone `#f0ede4`, chrome `#b9c6c9`.
- Type: Archivo (variable display + body), Instrument Serif italic for accent
  phrases, DM Mono for indices and labels — all locally hosted.
- The page sits in an inset, rounded shell; the nav, mobile menu and footer are
  identical on both pages.
- All motion respects `prefers-reduced-motion`.

`web/public/assets/css/site.css` carries only the changes made for the dynamic
build (the ticker fix below, review modal, media fallback, empty states) and
`web/public/assets/css/admin.css` is the panel's own stylesheet, loaded only
under `/admin`.

## The ticker fix

The original build left a bone-coloured band above the announcement ticker:
`.site-header` pulled itself up with `margin-bottom: calc(var(--nav-h) * -1)`
while `.offers` reserved `margin-top: var(--nav-h)`, so the shell's background
showed through between the header and the hero.

The ticker is now the **first child of the shell**, before the header, and
`.offers { margin-top: 0 }`. The hero already reserves
`padding-top: calc(var(--nav-h) + …)`, so the transparent nav still overlaps the
dark hero exactly as designed — and the gap is gone.

Verified in a real browser at 1440 / 1280 / 768 / 390 px: the distance between
the shell's top edge and the ticker's top edge measures **0 px** at every width.

## Reviews: modal, not a permanent form

The old “Add a review” block was a fixed part of the page. It is now a compact
button that opens a `<dialog>` modal: full name, email, an interactive 1–5 star
radiogroup, the review text, and an optional profile photo that uploads to
`/api/public/upload` before submission.

- Client validation runs before any request is sent; an empty form produces no
  network call at all (verified: zero requests on empty submit).
- Submitting returns an honest status — the review goes to the moderation queue
  and appears on the site only after approval.
- The modal resets every field each time it opens, closes on `Esc`, on the close
  button, and on a click outside.

## Social media manager

Every social card comes from one of three media sources, chosen in the admin
form and stored on the record as `mediaType`:

| Source | What you upload | What the card shows |
| --- | --- | --- |
| **Image** | one photograph | the photograph, as an ordinary image |
| **Video** | a video file **and** a cover photograph | the cover, then the video itself on hover |
| **Instagram Reel** | nothing — paste the public reel URL | Instagram's own embed of the reel |

The form only shows the fields the chosen source needs: switching to *Video*
hides the image uploader and shows the video plus a required cover; switching to
*Instagram* hides everything but the URL field. Uploads report real progress
from `XMLHttpRequest`, show a preview before you save, and any warning the API
returns (for example a file it could not convert) is displayed rather than
hidden.

### iPhone media

Files taken straight off an iPhone are supported, and the server decides what a
file *is* from its bytes rather than trusting its name:

| What you upload | Stored as | Public card |
| --- | --- | --- |
| `IMG_XXXX.JPG` | the JPG, unchanged | image |
| `IMG_XXXX.HEIC` / `.HEIF` | converted to JPEG (original kept) | image |
| `IMG_XXXX.PNG` / `.WebP` / `.AVIF` / `.GIF` | unchanged | image |
| `IMG_XXXX.MP4` | unchanged | video |
| `IMG_XXXX.MOV` / `.M4V` | transcoded to MP4 H.264 + AAC (original kept) | video |

The extension on the browser's file picker accepts all of these, and so does the
server. A file that lies about its type (a `.mp4` that is really text) is
rejected with 415 — the check is on the actual bytes.

### Public behaviour on the homepage

- **Images** are ordinary images — nothing happens on hover, and clicking a card
  never opens a larger view. There is no lightbox, no modal and no
  click-to-enlarge anywhere in the social grid.
- **Videos** show their cover image first. On a pointer device, hovering the
  card starts muted autoplay in place and leaving pauses and rewinds to the
  start. On touch, a tap toggles the same playback. Only one video plays at a
  time across the whole page, nothing autoplays on load, and a video the browser
  cannot play says so on the card instead of showing a frozen frame.
- **Instagram reels** are rendered in Instagram's own embed iframe, sized to the
  card so the grid never shifts while the reel loads.

### What Instagram's embed can and cannot do

The reel is embedded with Instagram's supported embed URL, built from the post
id in the link you paste — never from anything else, so an arbitrary URL can
never be pointed at the iframe. Two honest limits: **only public posts render**
(a private or deleted reel shows Instagram's own message inside the frame), and
Instagram controls everything inside the frame, including its size and its
scrolling. Instagram does not support the hover-to-play behaviour, so reel cards
do not try to fake it.

### Backward compatibility

The old `thumb`, `preview`, `url` and `embed` fields are still written and read.
An entry created by the old admin form keeps working without a migration; a
one-off script folds those records into the new fields so old and new entries
describe themselves the same way:

```bash
cd server
npm run migrate:social-media           # dry run — prints what it would change
npm run migrate:social-media -- --apply
```

It never deletes a field, overwrites an existing value, touches a record that
already has a media type, or removes an entry. Running it twice is a no-op.

## Media

All original media is preserved in `web/public/assets/`; every path the old
pages used still resolves. Images render through `SmartImage`, which replaces a
broken or missing file with a labelled placeholder block so a section never
shows a torn-image icon.

Uploaded images are written by the API to `server/uploads/` and served at
`/uploads/<file>` through the rewrite. The credits table from the original
static build is kept in [`docs/MEDIA-CREDITS.md`](docs/MEDIA-CREDITS.md) — all
photography is Pexels stock standing in for the gym's own media and should be
swapped before launch.

## Before launch — placeholders to replace

Marked in the UI, not hidden. Nothing below is invented anywhere in the code.

| Where | Placeholder | Replace with |
| --- | --- | --- |
| Everywhere | `hello@gymboxx.example` | real email |
| Join / about / footer / menu | “Exact address to be added” | full address |
| Join / about / footer | “Hours to be confirmed” | opening hours |
| Reviews | five demo quotes, `Demo NN` chips, stock portraits | real, permissioned member feedback |
| Social links | “Channel link to be added” (YouTube) | real channel URL |
| Social cards | four slots with no URL | real Reel / YouTube URLs |
| Trainers | `Trainer 01–04`, roles, facts, portraits | verified names, specialisms, credentials, photos |
| About / founder | name, role, quote, story, portrait | the founder's verified words and photograph |
| Testimonials (about) | three slots, no links | permissioned Instagram Reels + thumbnails |
| Membership | pass name/plan/validity, inclusions | confirmed plan names and terms — no prices until supplied |
| Equipment / gallery / portraits | representative Pexels media | real gym photography |

## Tests

```bash
# API — 50 checks: auth, authz, CRUD, moderation, content merge, validation
node scripts/api-smoke.mjs

# Media handling (run from server/)
npm run test:media       # magic-byte detection, HEIC→JPEG, MOV→MP4
npm run test:schema      # the three media sources and Instagram URL rules
npm run test:upload       # all three workflows through the real endpoint
```

They cover: a wrong password returns 401, no password hash ever leaves the API,
an unapproved review is not visible publicly, an approved one is, a rejected one
is hidden again, every collection's CRUD round-trips, a content patch deep
merges without wiping other sections, every social entry resolves to a usable
media kind, and legacy `thumb`/`preview` fields still resolve.

The media tests prove: JPG/PNG/MP4 are stored unchanged, a real iPhone MOV is
detected and transcoded to playable MP4 with the original kept, a HEIC-named
image is identified by its bytes and not its name, and a file that lies about
its type is rejected with 415.

Browser QA (Playwright + Edge) is checked at 1440 / 1280 / 768 / 390 px: no
console errors on any public or admin route, no horizontal overflow, no broken
images, the hero video plays, the review modal validates, every admin page
renders, and content edits reach the public site on the next request. The social
media manager is checked end to end for all three sources, including hover
playback, pause-and-rewind on leave, tap playback on touch, one-at-a-time
playback, and the Instagram embed inside the grid.

## Interaction notes

- Hero video autoplays muted/inline with a visible pause/play control; with
  `prefers-reduced-motion` the film stays paused and entrance motion is off.
- The mobile menu traps focus, locks the page, closes on `Esc`, restores focus.
- Gallery stills open a native `<dialog>` lightbox; social cards open a video
  dialog that is empty-state safe. Nothing autoplays or navigates away.
- No analytics, no third-party scripts. Every CTA is a real link or a clearly
  marked placeholder.