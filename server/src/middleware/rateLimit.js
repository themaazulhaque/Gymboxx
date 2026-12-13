import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

/* --------------------------------------------------------------------------
   RATE LIMITING

   One place defines every limiter, so the policies are visible together and a
   route picks a limiter instead of inventing its own numbers.

   Rules:
     - health probes are never limited (a 5-minute UptimeRobot ping must never
       be starved by real traffic), and neither are CORS preflights;
     - every refusal is JSON: `{ ok:false, error, retryAfter }` with a real
       `Retry-After` header in seconds plus the standard RateLimit-* headers;
     - the windows are per-IP. On Render the client IP arrives in
       X-Forwarded-For, which `trust proxy` (see app.js) trusts for one hop.

   All numbers come from the environment, so a deployment can tighten or relax
   a policy without a code change. The defaults match the original inline
   limits, so behaviour does not change on upgrade.
   -------------------------------------------------------------------------- */

const isHealthProbe = req =>
  req.path === '/health' ||
  req.path === '/api/health' ||
  req.originalUrl === '/health' ||
  req.originalUrl.startsWith('/health?') ||
  req.originalUrl === '/api/health' ||
  req.originalUrl.startsWith('/api/health?');

/**
 * Builds one limiter with a consistent JSON refusal.
 *
 * `skip` lets a route exempt more than health and preflight (for example, the
 * write limiter only counts mutations).
 */
const createLimiter = ({ name, windowMs, limit, message, skip }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    /* `skip` also protects health checks from every route-level limiter. */
    skip: req => {
      if (req.method === 'OPTIONS') return true;
      if (isHealthProbe(req)) return true;
      return skip ? skip(req) : false;
    },
    handler: (req, res, _next, options) => {
      /* `resetTime` is set by the store; fall back to the full window. */
      const resetAt = req.rateLimit?.resetTime;
      const resetMs = resetAt instanceof Date ? resetAt.getTime() : Date.now() + windowMs;
      const retryAfter = Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));

      res.setHeader('Retry-After', String(retryAfter));
      res.setHeader('Cache-Control', 'no-store');
      res.status(options.statusCode).json({
        ok: false,
        error: message,
        retryAfter,
        limit,
        windowMs
      });
    }
  });

/* A no-op that keeps route wiring identical when rate limiting is disabled. */
const disabled = (_req, _res, next) => next();

const guard = limiter => (env.rateLimit.enabled ? limiter : disabled);

/* --------------------------------------------------------------- general API */

/** Generous ceiling for ordinary reads: a busy public site plus the admin panel. */
export const apiLimiter = guard(
  createLimiter({
    name: 'api',
    windowMs: env.rateLimit.windowMs,
    limit: env.rateLimit.max,
    message: 'Too many requests. Please slow down and try again in a moment.'
  })
);

/* ---------------------------------------------------------------------- auth */

/** Sign-in and first-run setup: the strictest limit in the system. */
export const authLimiter = guard(
  createLimiter({
    name: 'auth',
    windowMs: env.rateLimit.authWindowMs,
    limit: env.rateLimit.authMax,
    message: 'Too many sign-in attempts. Try again in a few minutes.'
  })
);

/* --------------------------------------------------------------------- writes */

/**
 * Admin mutations only. Reads inside the admin panel are already covered by
 * the general limiter, so browsing a list never consumes a write allowance.
 */
export const writeLimiter = guard(
  createLimiter({
    name: 'write',
    windowMs: env.rateLimit.writeWindowMs,
    limit: env.rateLimit.writeMax,
    message: 'Too many changes in a short time. Wait a moment and save again.',
    skip: req => ['GET', 'HEAD', 'OPTIONS'].includes(req.method)
  })
);

/* ------------------------------------------------------------- public writes */

export const enquiryLimiter = guard(
  createLimiter({
    name: 'enquiry',
    windowMs: env.rateLimit.enquiryWindowMs,
    limit: env.rateLimit.enquiryMax,
    message: 'Too many requests from this connection. Try again later.'
  })
);

/* ---------------------------------------------------------------- media */

export const uploadLimiter = guard(
  createLimiter({
    name: 'upload',
    windowMs: env.rateLimit.uploadWindowMs,
    limit: env.rateLimit.uploadMax,
    message: 'Too many uploads in a short time. Try again in a moment.'
  })
);

export const recropLimiter = guard(
  createLimiter({
    name: 'recrop',
    windowMs: env.rateLimit.uploadWindowMs,
    limit: env.rateLimit.recropMax,
    message: 'Too many re-crops in a short time. Try again in a moment.'
  })
);

export const publicUploadLimiter = guard(
  createLimiter({
    name: 'public-upload',
    windowMs: env.rateLimit.publicUploadWindowMs,
    limit: env.rateLimit.publicUploadMax,
    message: 'Too many uploads from this connection. Try again later.'
  })
);

/* ---------------------------------------------------------------------- push */

export const pushLimiter = guard(
  createLimiter({
    name: 'push',
    windowMs: env.rateLimit.pushWindowMs,
    limit: env.rateLimit.pushMax,
    message: 'Too many attempts. Try again later.'
  })
);

export default {
  apiLimiter,
  authLimiter,
  writeLimiter,
  enquiryLimiter,
  uploadLimiter,
  recropLimiter,
  publicUploadLimiter,
  pushLimiter
};
