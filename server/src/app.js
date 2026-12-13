import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import env from './config/env.js';
import { attachUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { apiLimiter, writeLimiter } from './middleware/rateLimit.js';
import { uploadRootDir } from './middleware/upload.js';
import { health } from './routes/health.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import siteRoutes from './routes/site.js';
import adminRoutes from './routes/admin.js';
import adminCollectionRoutes from './routes/adminCollections.js';
import adminCrudRoutes from './routes/adminCrud.js';
import pushRoutes from './routes/push.js';
import uploadRoutes from './routes/upload.js';

const app = express();

/* Render (and every other managed host) terminates TLS in front of the
   process and forwards the client address in X-Forwarded-For. Trusting one
   hop is what lets rate limiting and `req.ip` see the real visitor instead of
   the proxy. TRUST_PROXY overrides it (a numeric hop count, true, or false). */
app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');

/* --------------------------------------------------------------- hardening */

/* Response headers every response carries. A Content-Security-Policy is
   deliberately absent: the public site embeds YouTube and Instagram players,
   whose frames and media host a long list of origins. A policy tight enough to
   matter would break them, and a policy loose enough to allow them is
   decoration. The Next.js layer carries the site's own headers. */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  if (env.isProd) {
    /* HSTS is only meaningful over https, and only safe to demand in prod. */
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
});

/* ------------------------------------------------------------ health probe */

/* Registered before CORS, body parsing, rate limiting and auth: a monitor ping
   must be answerable even while a proxy or a limiter is misbehaving, and it
   must never be counted against a real user's allowance. Also served at
   `/api/health` by routes/site.js, for clients that only probe under `/api`. */
app.get('/health', health);
app.head('/health', health);

/* ------------------------------------------------------------------ core */

app.use(
  cors({
    origin: (origin, cb) => {
      /* Same-origin traffic (through the Next.js rewrite) sends no Origin. */
      if (!origin) return cb(null, true);
      cb(null, env.isOriginAllowed(origin));
    },
    credentials: true
  })
);

app.use(express.json({ limit: env.bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: env.bodyLimit }));
app.use(cookieParser());
app.use(attachUser);

/* --------------------------------------------------------------- uploads */

fs.mkdirSync(uploadRootDir, { recursive: true });
app.use(
  '/uploads',
  express.static(uploadRootDir, {
    maxAge: '7d',
    setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff')
  })
);

/* ---------------------------------------------------------------- routes */

/* One general ceiling for the whole API, then a stricter allowance for admin
   mutations. Health probes and CORS preflights are skipped by both. */
app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', siteRoutes);

/* The write allowance is its own layer so every admin route below inherits it,
   not only the first mount. GET/HEAD are skipped inside the limiter, so
   browsing a list never consumes it. */
app.use('/api/admin', writeLimiter);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', adminCollectionRoutes);
app.use('/api/admin', adminCrudRoutes);
app.use('/api/admin/push', pushRoutes);
app.use('/api/upload', uploadRoutes);

/* ------------------------------------------------------- static fallback */

// In production the API can also serve the built Next.js app if it is copied
// into `web/out`. During development the Next dev server handles the site.
const staticDir = path.resolve(process.cwd(), '../web/out');
if (fs.existsSync(staticDir)) {
  app.use(express.static(staticDir, { index: false }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

export default app;
