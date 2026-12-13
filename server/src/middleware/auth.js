import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/User.js';

export const AUTH_COOKIE = env.cookie.name;

export const signToken = user =>
  jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email, ver: user.tokenVersion ?? 0 },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

/**
 * Retires every token issued for this user before now.
 *
 * Called by sign-out and by a password change, so both genuinely end the
 * sessions rather than only dropping the cookie in this one browser.
 */
export const revokeSessions = async user => {
  await User.findByIdAndUpdate(user._id, { $inc: { tokenVersion: 1 } });
};

export const setAuthCookie = (res, token) => {
  /* The browser sees the Next.js origin (the rewrite forwards this Set-Cookie),
     so a Lax cookie is enough in production. The values come from the
     environment for a deployment that really is cross-site. */
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: env.cookie.sameSite,
    secure: env.cookie.secure,
    domain: env.cookie.domain,
    maxAge: 1000 * 60 * 60 * 8,
    path: '/'
  });
};

export const clearAuthCookie = res => {
  res.clearCookie(AUTH_COOKIE, { path: '/' });
};

const readToken = req => {
  const header = req.get('authorization');
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.cookies && req.cookies[AUTH_COOKIE]) return req.cookies[AUTH_COOKIE];
  return null;
};

/** Attaches `req.user` when a valid token is present. Never rejects. */
export const attachUser = async (req, _res, next) => {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    /* The hidden tokenVersion is read so a token signed before a sign-out or
       a password change can be recognised as retired. */
    const user = await User.findById(payload.sub).select('name email role active tokenVersion');
    const retired =
      !user || !user.active || Number(payload.ver ?? 0) !== Number(user.tokenVersion ?? 0);
    if (!retired) req.user = user;
  } catch {
    /* invalid or expired token — treated as anonymous */
  }
  next();
};

/** Hard gate: 401 when there is no valid session. */
export const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ ok: false, error: 'Authentication required' });
  }
  next();
};

/** Hard gate: 403 when the signed-in user lacks the required role. */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ ok: false, error: 'Authentication required' });
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ ok: false, error: 'You do not have permission to do that' });
  }
  next();
};
