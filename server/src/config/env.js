import 'dotenv/config';

/* --------------------------------------------------------------------------
   Environment configuration.

   Every value is read from the process environment. Nothing is hardcoded and
   no secret has a usable default -- a missing JWT secret fails fast at boot
   rather than silently falling back to something guessable.

   The same file is used by three deployment shapes:

     local development   server/ + web/ on two ports, API on :4000
     Render              one API process, PORT injected by Render
     split deployment    Vercel front end + Render API, talking over CORS

   Anything that changes between those shapes lives here, so no route, model
   or helper has to know which platform it is running on.
   -------------------------------------------------------------------------- */

const isProd = process.env.NODE_ENV === 'production';

const required = (key, fallback) => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

/** A positive integer from the environment, or the default. */
const number = (key, fallback) => {
  const parsed = Number(process.env[key]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/** A comma-separated list, trimmed and without empty entries. */
const list = (value = '') =>
  String(value)
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean);

/**
 * Turns a configured origin into a matcher.
 * Exact origins compare as strings; `https://*.vercel.app` becomes a pattern so
 * a Vercel preview deployment is accepted without editing the allow-list on
 * every push, while an unrelated site still is not.
 */
const originPattern = entry => {
  if (entry === '*') return /^https?:\/\/[^/]+$/i;
  if (!entry.includes('*')) return null;
  const escaped = entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+');
  return new RegExp(`^${escaped}$`, 'i');
};

/* ----------------------------------------------------------------- origins */

const configuredOrigins = list(process.env.CORS_ORIGIN || (isProd ? '' : 'http://localhost:3000'));
const corsOrigins = configuredOrigins.filter(entry => !entry.includes('*'));
const corsOriginPatterns = configuredOrigins
  .map(originPattern)
  .filter(Boolean)
  /* Preview deployments are the one shape that genuinely needs a pattern. */
  .concat(list(process.env.CORS_ORIGIN_REGEX).map(entry => new RegExp(entry, 'i')));

const isOriginAllowed = origin => {
  if (!origin) return true; // same-origin proxied requests send no Origin
  if (corsOrigins.includes('*')) return true;
  if (corsOrigins.includes(origin)) return true;
  return corsOriginPatterns.some(pattern => pattern.test(origin));
};

/* --------------------------------------------------------------- cloudinary */

/* Values people leave in a copied example file. They are not credentials, and
   treating them as one would produce a deployment that looks configured but
   fails on the first upload. */
const PLACEHOLDER = /^(mock|placeholder|changeme|change-me|replace-me|your[-_].*|<.*>|xxx+)$/i;

const credential = value => {
  const trimmed = String(value || '').trim();
  return trimmed && !PLACEHOLDER.test(trimmed) ? trimmed : '';
};

const cloudinary = {
  cloudName: credential(process.env.CLOUDINARY_CLOUD_NAME),
  apiKey: credential(process.env.CLOUDINARY_API_KEY),
  apiSecret: credential(process.env.CLOUDINARY_API_SECRET),
  /* Cloudinary folders are a path, never absolute. `gymboxx` keeps every
     upload for this site together in a shared account. */
  folder: (process.env.CLOUDINARY_FOLDER || 'gymboxx').replace(/^\/+|\/+$/g, ''),
  /* True only when all three values are real. */
  configured: false
};
cloudinary.configured = Boolean(cloudinary.cloudName && cloudinary.apiKey && cloudinary.apiSecret);

/* `auto` uses Cloudinary when it is configured and the local/mock adapter
   otherwise. `cloudinary` refuses to boot without credentials (a deploy that
   asked for Cloudinary must not silently keep files on ephemeral disk), and
   `mock` is the explicit local/test adapter. */
const mediaDriver = (process.env.MEDIA_DRIVER || 'auto').toLowerCase();
if (!['auto', 'cloudinary', 'mock'].includes(mediaDriver)) {
  throw new Error('MEDIA_DRIVER must be one of: auto, cloudinary, mock');
}
if (mediaDriver === 'cloudinary' && !cloudinary.configured) {
  throw new Error(
    'MEDIA_DRIVER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.'
  );
}
const mediaStore = mediaDriver === 'mock' || !cloudinary.configured ? 'mock' : 'cloudinary';

/* ------------------------------------------------------------------- cookie */

/* Development keeps the historical secure/None pair so the admin session works
   on localhost:3000 -> localhost:4000. Production defaults to Lax because the
   browser talks to the Next origin and the rewrite forwards the cookie; both
   can be overridden for a deployment that really is cross-site. */
const cookieSameSite = (process.env.COOKIE_SAMESITE || (isProd ? 'lax' : 'none')).toLowerCase();
if (!['lax', 'strict', 'none'].includes(cookieSameSite)) {
  throw new Error('COOKIE_SAMESITE must be one of: lax, strict, none');
}

/* ------------------------------------------------------------------ limits */

const uploadDir = process.env.UPLOAD_DIR || 'uploads';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  version: process.env.npm_package_version || '1.0.0',

  /* Render injects PORT and terminates TLS in front of the process. */
  port: Number(process.env.PORT || 4000),
  trustProxy: (() => {
    const value = process.env.TRUST_PROXY;
    if (value === undefined) return 1;
    if (value === 'true') return true;
    if (value === 'false') return false;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 1;
  })(),

  mongodbUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/gymboxx'),
  jwtSecret: required('JWT_SECRET', isProd ? undefined : 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',

  /* Where the API believes it is reachable from. Render provides its public
     URL as RENDER_EXTERNAL_URL, so a correct absolute URL needs no manual
     setting there; PUBLIC_URL still wins when it is set. */
  publicUrl: (
    process.env.PUBLIC_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `http://localhost:${process.env.PORT || 4000}`
  ).replace(/\/+$/, ''),

  corsOrigin: configuredOrigins.join(','),
  corsOrigins,
  corsOriginPatterns,
  isOriginAllowed,

  /* Comma-separated (supports `https://*.vercel.app`). Kept in sync with the
     allow-list above so the realtime channel and the HTTP layer agree. */
  siteUrl: (process.env.SITE_URL || '').replace(/\/+$/, ''),

  cookie: {
    sameSite: cookieSameSite,
    /* Secure by default: localhost is treated as a secure context, and the
       production cookie travels over HTTPS. COOKIE_SECURE=false is available
       for an unusual plain-HTTP deployment, but it will break SameSite=None. */
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : true,
    domain: process.env.COOKIE_DOMAIN || undefined,
    name: process.env.COOKIE_NAME || 'gymboxx_admin_token'
  },

  uploadDir,
  /* Stills from a phone are small; video needs a much larger ceiling, and the
     admin media manager is the only place that accepts it. */
  maxUploadBytes: number('MAX_UPLOAD_BYTES', 8 * 1024 * 1024),
  maxVideoBytes: number('MAX_VIDEO_BYTES', 100 * 1024 * 1024),
  bodyLimit: process.env.BODY_LIMIT || '1mb',

  /* Web Push. Both keys must come from the environment: the private key is
     used on the server only and is never sent to a browser. Push stays off
     when they are absent, and the enquiry still saves either way. */
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    /* A contact address or a mailto: URL, as the specification requires. */
    subject: process.env.VAPID_SUBJECT || 'mailto:admin@gymboxx.example'
  },

  admin: {
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
    name: process.env.ADMIN_NAME || 'GYMBOXX Admin'
  },

  cloudinary,
  media: {
    driver: mediaDriver,
    /* The adapter actually in use: `cloudinary` or `mock`. */
    store: mediaStore,
    /* True when a production deploy is quietly storing media on the process
       disk, which Render erases on the next deploy or restart. */
    ephemeral: isProd && mediaStore === 'mock'
  },

  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
    windowMs: number('RATE_LIMIT_WINDOW_MS', 60_000),
    max: number('RATE_LIMIT_MAX', 600),
    authWindowMs: number('RATE_LIMIT_AUTH_WINDOW_MS', 10 * 60_000),
    authMax: number('RATE_LIMIT_AUTH_MAX', 10),
    writeWindowMs: number('RATE_LIMIT_WRITE_WINDOW_MS', 10 * 60_000),
    writeMax: number('RATE_LIMIT_WRITE_MAX', 240),
    enquiryWindowMs: number('RATE_LIMIT_ENQUIRY_WINDOW_MS', 60 * 60_000),
    enquiryMax: number('RATE_LIMIT_ENQUIRY_MAX', 10),
    uploadWindowMs: number('RATE_LIMIT_UPLOAD_WINDOW_MS', 10 * 60_000),
    uploadMax: number('RATE_LIMIT_UPLOAD_MAX', 60),
    recropMax: number('RATE_LIMIT_RECROP_MAX', 120),
    publicUploadWindowMs: number('RATE_LIMIT_PUBLIC_UPLOAD_WINDOW_MS', 60 * 60_000),
    publicUploadMax: number('RATE_LIMIT_PUBLIC_UPLOAD_MAX', 20),
    pushWindowMs: number('RATE_LIMIT_PUSH_WINDOW_MS', 60 * 60_000),
    pushMax: number('RATE_LIMIT_PUSH_MAX', 30)
  }
};

if (isProd && env.jwtSecret === 'dev-only-insecure-secret-change-me') {
  throw new Error('JWT_SECRET must be set to a strong random value in production.');
}

/* Configuration problems that should not stop the boot but must be visible in
   the deploy log. The server prints these once, before it starts listening. */
env.warnings = [];
if (isProd && !cloudinary.configured) {
  env.warnings.push(
    'CLOUDINARY_* is not configured: media uploads use the local mock adapter and will not survive a Render restart. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.'
  );
}
if (isProd && env.corsOrigins.some(origin => /localhost|127\.0\.0\.1/.test(origin))) {
  env.warnings.push(
    'CORS_ORIGIN still contains a localhost entry in production. Set it to the deployed front-end origin(s).'
  );
}
if (isProd && /localhost|127\.0\.0\.1/.test(env.publicUrl)) {
  env.warnings.push('PUBLIC_URL points at localhost in production; set it to the API public URL.');
}
if (isProd && env.cookie.sameSite === 'none' && !env.cookie.secure) {
  env.warnings.push('COOKIE_SAMESITE=none requires COOKIE_SECURE=true; browsers drop the cookie otherwise.');
}

export default env;
