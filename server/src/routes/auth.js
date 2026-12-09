import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import { User } from '../models/User.js';
import {
  AUTH_COOKIE,
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signToken
} from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  setupSchema
} from '../validators/schemas.js';
import { logActivity } from '../lib/activity.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many sign-in attempts. Try again in a few minutes.' }
});

/** Current session — the admin panel calls this on boot. */
router.get('/me', async (req, res, next) => {
  try {
    if (!req.user) {
      return res.json({ ok: true, authenticated: false, user: null });
    }
    res.json({
      ok: true,
      authenticated: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * First-run setup. Only works while no admin account exists — once one does,
 * the endpoint is permanently closed and staff are added by an existing owner.
 */
router.post('/setup', loginLimiter, validate(setupSchema), async (req, res, next) => {
  try {
    const existing = await User.countDocuments();
    if (existing > 0) {
      throw new HttpError(403, 'An administrator account already exists');
    }

    const user = new User({
      email: req.valid.body.email,
      name: req.valid.body.name,
      role: 'owner'
    });
    await user.setPassword(req.valid.body.password);
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);
    await logActivity({
      type: 'auth.login',
      message: `First administrator account created for ${user.email}`,
      actor: user.email
    });

    res.status(201).json({
      ok: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    next(error);
  }
});

/** Sign in. Rate limited, and generic errors so accounts cannot be probed. */
router.post('/login', loginLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.valid.body;
    const user = await User.findOne({ email }).select('+passwordHash');

    const ok = user && user.active && (await user.verifyPassword(password));
    if (!ok) {
      await logActivity({
        type: 'auth.failed',
        message: `Failed sign-in attempt for ${email}`,
        actor: 'anonymous'
      });
      throw new HttpError(401, 'Email or password is incorrect');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);
    await logActivity({
      type: 'auth.login',
      message: `${user.email} signed in`,
      actor: user.email
    });

    res.json({
      ok: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.post('/change-password', requireAuth, validate(changePasswordSchema), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.valid.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) throw new HttpError(404, 'Account not found');

    const ok = await user.verifyPassword(currentPassword);
    if (!ok) throw new HttpError(401, 'Current password is incorrect');

    await user.setPassword(newPassword);
    await user.save();

    await logActivity({
      type: 'auth.login',
      message: `${user.email} changed their password`,
      actor: user.email
    });

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
export { AUTH_COOKIE, env };
