# Deployment

GYMBOXX RELOADED deploys as two services plus two managed providers:

| Piece | Host | What it runs |
| --- | --- | --- |
| Front end | **Vercel** | `web/` — Next.js (App Router) |
| API | **Render** (Web Service) | `server/` — Express + Socket.IO |
| Database | **MongoDB Atlas** | The cluster `MONGODB_URI` points at |
| Media | **Cloudinary** | Every uploaded image/video, once credentials are set |

The browser still talks to one origin (the Vercel domain). Next.js proxies
`/api/*`, `/uploads/*` and `/socket.io/*` to Render, so the httpOnly admin
cookie stays same-site, the live enquiry channel can authorise its handshake,
and the public site needs no CORS entry. `NEXT_PUBLIC_SOCKET_URL` exists only
as an override for a deployment that serves both from one host under another
name.

Both apps read every host, port, origin and credential from the environment.
There are no hardcoded `localhost`/`127.0.0.1` values in shipped code; the
defaults below only apply when a variable is genuinely unset during local
development.

---

## 1. Before you deploy (manual, one-time)

1. **MongoDB Atlas** — create a free cluster, a database user and a network
   access rule for Render. Copy the SRV connection string
   (`mongodb+srv://.../gymboxx?retryWrites=true&w=majority`).
2. **Cloudinary** — create an account and copy the three values from
   *Dashboard → Product Environment Credentials*: cloud name, API key, API
   secret. Create a folder named `gymboxx` (or set `CLOUDINARY_FOLDER`).
3. **Generate a JWT secret**:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

4. Decide the admin credentials for the first account (`ADMIN_EMAIL`,
   `ADMIN_PASSWORD`). They are only used by `npm run seed`; the password is
   stored as a bcrypt hash and never returned by the API.

---

## 2. Render — the API

`render.yaml` in the repository root describes the service. Deploy with
**Dashboard → New → Blueprint → select this repo**, or create a Web Service
manually with the values below.

| Setting | Value |
| --- | --- |
| Root directory | `server` |
| Runtime | Node |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/health` |
| Instance | Free is enough to start; it sleeps after ~15 min idle |

### Environment variables (Render → Environment)

Render injects `PORT` itself — never set it. `RENDER_EXTERNAL_URL` is also
injected; `PUBLIC_URL` only needs setting when a custom domain sits in front
of the service.

| Variable | Required | Value / notes |
| --- | --- | --- |
| `NODE_ENV` | yes | `production` |
| `MONGODB_URI` | yes | Atlas SRV string |
| `JWT_SECRET` | yes | 96-char hex from step 1; a weak or default secret stops the boot |
| `PUBLIC_URL` | no | e.g. `https://gymboxx-api.onrender.com`; defaults to `RENDER_EXTERNAL_URL` |
| `CORS_ORIGIN` | yes | e.g. `https://gymboxx.vercel.app,https://*.vercel.app` |
| `SITE_URL` | no | the Vercel production URL (used in docs/monitoring) |
| `TRUST_PROXY` | no | defaults to `1`, correct behind Render's proxy |
| `COOKIE_SAMESITE` | no | defaults to `lax`; use `none` only for a genuinely cross-site setup |
| `COOKIE_SECURE` | no | defaults to `true` |
| `ADMIN_EMAIL` | seed only | first account email |
| `ADMIN_PASSWORD` | seed only | first account password |
| `ADMIN_NAME` | no | display name for the seeded account |
| `CLOUDINARY_CLOUD_NAME` | yes in production | Cloudinary dashboard |
| `CLOUDINARY_API_KEY` | yes in production | Cloudinary dashboard |
| `CLOUDINARY_API_SECRET` | yes in production | Cloudinary dashboard — never commit |
| `CLOUDINARY_FOLDER` | no | defaults to `gymboxx` |
| `MEDIA_DRIVER` | no | `auto` (default), `cloudinary` or `mock` |
| `UPLOAD_DIR` | no | set to `/tmp/gymboxx-uploads` on Render (working files only) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | no | leave unset to keep web push off; enquiries still save |

The `render.yaml` blueprint already sets `NODE_ENV`, cookie flags, upload
directory and the non-secret Cloudinary settings, and asks for the secrets.

### Seed the first admin (once)

From the Render Shell (or locally with the same `MONGODB_URI`):

```bash
cd server && npm run seed
```

### Verify

```bash
curl -s https://<service>.onrender.com/health
curl -s https://<service>.onrender.com/api/health
```

Both return HTTP 200 with the same JSON body:

```json
{
  "ok": true,
  "status": "ok",
  "service": "gymboxx-api",
  "version": "1.0.0",
  "env": "production",
  "media": "cloudinary",
  "uptime": 42,
  "timestamp": "2026-01-01T10:00:00.000Z",
  "db": { "status": "connected", "readyState": 1 }
}
```

`status` is `ok`, `starting` or `degraded`; the endpoint always answers `200`
so a transient database reconnect does not make Render restart a healthy
service. It never waits on MongoDB (it reads `mongoose.connection.readyState`),
never requires auth and is never rate limited.

---

## 3. Vercel — the front end

**Dashboard → Add New → Project → import the repo.**

| Setting | Value |
| --- | --- |
| Root directory | `web` |
| Framework preset | Next.js (auto-detected) |
| Build command | `npm run build` (default) |
| Install command | `npm install` (default; the lockfile is in `web/`) |

No `vercel.json` is needed: the root-directory setting is enough, and
`web/next.config.mjs` owns the rewrites and headers.

### Environment variables (Vercel → Settings → Environment Variables)

Apply to **Production and Preview**.

| Variable | Required | Value |
| --- | --- | --- |
| `API_ORIGIN` | **yes** | `https://<service>.onrender.com` |
| `SITE_URL` | yes | `https://gymboxx.vercel.app` (or the custom domain) |
| `NEXT_PUBLIC_SOCKET_URL` | no | leave empty; the `/socket.io/*` rewrite keeps the channel same-origin so the session cookie authorises it |

A production build **fails on purpose** when `API_ORIGIN` is missing (Vercel
sets `VERCEL=1`), with an error naming the variable — a front end that silently
calls `localhost` is worse than a failed build.

After changing an environment variable, redeploy. `NEXT_PUBLIC_*` values are
baked into the browser bundle, so they need a fresh build.

### Preview deployments

Each preview gets a new `*.vercel.app` host. `CORS_ORIGIN` on Render can use a
wildcard (`https://*.vercel.app`); it matches one or more characters in the
host and is checked for HTTP and Socket.IO with the same allow-list.

---

## 4. UptimeRobot

Render's free instance sleeps after ~15 minutes without traffic, which makes
the first visit after a quiet period slow. A 5-minute ping keeps it warm and
reports outages.

1. **Add New Monitor → HTTPS**.
2. URL: `https://<service>.onrender.com/health`
3. Interval: **5 minutes**.
4. Method `GET`, expected status `200`, keyword `"ok": true` (optional).
5. Alerts: email at minimum.

`/health` is cheap: no database query, no auth, no rate-limit bucket, and a
`Cache-Control: no-store` response so no monitor or CDN serves a stale answer.
A ping every 5 minutes costs one request per interval — well inside Render and
UptimeRobot limits, and the general API limiter skips health probes entirely.

---

## 5. Media: Cloudinary vs the local mock

`server/src/lib/storage.js` is the only place uploads leave the process.

| Situation | Adapter | What happens |
| --- | --- | --- |
| `CLOUDINARY_*` set (all three) | Cloudinary | The processed file, its original and any video poster are uploaded to `https://res.cloudinary.com/...`; local working copies are deleted; the record stores absolute URLs |
| `CLOUDINARY_*` missing, `MEDIA_DRIVER=auto` | mock | Files stay in `UPLOAD_DIR` and are served from `/uploads/*`, exactly as before |
| `MEDIA_DRIVER=mock` | mock | Always local disk — used by tests and offline work |
| `MEDIA_DRIVER=cloudinary` without credentials | — | The API **refuses to boot**, so a deploy cannot silently lose media |
| `NODE_ENV=production` with the mock adapter | mock | Boots, but logs a loud warning: files will not survive a restart |

Placeholder values (`mock`, `changeme`, `<...>`) are treated as unset, so a
copied example file cannot masquerade as a configured account.

Re-cropping an existing Cloudinary asset downloads it to a temporary file,
re-frames it with the existing sharp/ffmpeg pipeline, uploads the derivative
and deletes the temporary copy. Only `res.cloudinary.com` URLs are downloaded
(no arbitrary-URL fetch).

Old `/uploads/*` records keep working: re-cropping them publishes the
derivative to Cloudinary, and existing records are left untouched until they
are edited.

---

## 6. Rate limiting

All limits live in `server/src/middleware/rateLimit.js` and are configurable
through `server/.env` (documented in `server/.env.example`).

| Bucket | Default | Applies to |
| --- | --- | --- |
| general API | 600 / min / IP | every `/api/*` request |
| auth | 10 / 10 min / IP | login, first-run setup, password change |
| write | 240 / 10 min / IP | admin non-GET requests |
| enquiry | 10 / hour / IP | public membership enquiries |
| public upload | 20 / hour / IP | public review photo |
| admin upload | 60 / 10 min / IP | media upload |
| re-crop | 120 / 10 min / IP | media re-crop |
| push | 30 / hour / IP | push subscription |

A refusal is JSON with a real `Retry-After` header (seconds) plus the standard
`RateLimit-*` headers:

```json
{ "ok": false, "error": "Too many requests. Please slow down and try again in a moment.", "retryAfter": 37, "limit": 600, "windowMs": 60000 }
```

Health probes (`/health`, `/api/health`) and CORS preflights are skipped by
every limiter, so a monitor can never be starved by real traffic.
`RATE_LIMIT_ENABLED=false` turns limiting off entirely (useful for a load test
or a local stress run) without changing route wiring.

---

## 7. Checklist

- [ ] Atlas cluster reachable from Render; `MONGODB_URI` set
- [ ] `JWT_SECRET` is a fresh 96-char hex value
- [ ] `CORS_ORIGIN` lists the Vercel production URL (and `https://*.vercel.app` for previews)
- [ ] `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` set
- [ ] `UPLOAD_DIR=/tmp/gymboxx-uploads` on Render
- [ ] Render `/health` returns `{"ok":true,...}` and `media:"cloudinary"`
- [ ] `npm run seed` run once; the seeded password rotated
- [ ] Vercel has `API_ORIGIN` and `SITE_URL`
- [ ] Production build passes (`cd web && npm run build`)
- [ ] Admin login works, an upload appears on `res.cloudinary.com`, live enquiry alerts connect
- [ ] UptimeRobot monitor on `/health`, 5-minute interval, alert email confirmed

---

## 8. Local development

Unchanged: `node scripts/start-mongodb.mjs`, `cd server && npm start`,
`cd web && npm run dev`. Copy `server/.env.example` → `server/.env` and, if you
want explicit origins, `web/.env.example` → `web/.env.local`. With no
`CLOUDINARY_*` values and no `web/.env.local`, both apps fall back to
`localhost:4000` / `localhost:3000` and local-disk media.
