import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/User.js';

export const AUTH_COOKIE = 'gymboxx_admin_token';

export const signToken = user =>
  jwt.sign({ sub: user._id.toString(), role: user.role, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn
  });

export const setAuthCookie = (res, token) => {
  const isLocalhost = !env.isProd;
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: isLocalhost ? 'none' : 'lax',
    secure: isLocalhost ? true : env.isProd,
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
    const user = await User.findById(payload.sub).select('name email role active');
    if (user && user.active) req.user = user;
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
