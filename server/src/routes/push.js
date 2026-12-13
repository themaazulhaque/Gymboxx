import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { pushLimiter } from '../middleware/rateLimit.js';
import { HttpError } from '../middleware/error.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { pushEnabled, vapidPublicKey, notifyUsers } from '../lib/push.js';
import { logActivity } from '../lib/activity.js';
import { validate } from '../middleware/validate.js';
import { publicKeySchema, subscriptionSchema } from '../validators/schemas.js';
import { User } from '../models/User.js';

/*
  Push subscription routes.

  Every route here requires a valid session. A subscription is always bound to
  the user who created it â€” the id comes from the session, never from the
  request body â€” so one administrator can never list, replace or delete another
  administrator's device, and an unauthenticated visitor cannot subscribe at
  all.
*/

const router = Router();

/* A subscription is small and rare; this only stops a script hammering the
   endpoint, not a real administrator. */
const subscribeLimiter = pushLimiter;

/** The public key the browser needs to subscribe. No secret is exposed. */
router.get('/key', requireAuth, (_req, res) => {
  res.json({ ok: true, enabled: pushEnabled, publicKey: vapidPublicKey() });
});

/**
 * Register this device.
 *
 * The same browser subscribing again replaces its record (the endpoint is
 * unique), so a device can never appear twice and a notification can never be
 * delivered twice to one device.
 */
router.post('/subscribe', requireAuth, subscribeLimiter, validate(subscriptionSchema), async (req, res, next) => {
  try {
    const { endpoint, keys } = req.valid.body;

    const existing = await PushSubscription.findOne({ endpoint });
    if (existing && String(existing.user) !== String(req.user._id)) {
      /* A browser's endpoint belongs to whoever subscribed it. */
      throw new HttpError(409, 'This device is already registered by another account.');
    }

    const subscription = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        user: req.user._id,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        userAgent: String(req.headers['user-agent'] || '').slice(0, 400),
        failedAt: null
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    await logActivity({
      type: 'push.subscribed',
      message: 'Notifications enabled on this device',
      actor: req.user.email,
      targetType: 'push',
      targetId: subscription._id.toString()
    });

    res.status(201).json({ ok: true, subscription: { id: subscription._id, endpoint: subscription.endpoint } });
  } catch (error) {
    next(error);
  }
});

/** Remove this device, by its endpoint. Only its owner may do so. */
router.post('/unsubscribe', requireAuth, validate(publicKeySchema), async (req, res, next) => {
  try {
    const result = await PushSubscription.deleteOne({
      endpoint: req.valid.body.endpoint,
      user: req.user._id
    });
    if (!result.deletedCount) throw new HttpError(404, 'This device is not subscribed.');
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/**
 * This device's status, and the page's account-wide view.
 *
 * The list is always scoped to the session's own user, so it can never be
 * used to enumerate another administrator's devices.
 */
router.get('/status', requireAuth, async (req, res, next) => {
  try {
    const devices = await PushSubscription.find({ user: req.user._id, failedAt: null })
      .sort({ createdAt: -1 })
      .select('endpoint userAgent lastNotifiedAt createdAt')
      .lean();

    res.json({
      ok: true,
      enabled: pushEnabled,
      devices: devices.map(device => ({
        id: device._id,
        endpoint: device.endpoint,
        userAgent: device.userAgent,
        lastNotifiedAt: device.lastNotifiedAt,
        createdAt: device.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Send a real notification to the caller's own devices.
 *
 * The body is fixed and no enquiry is invented: it proves the path works
 * without exposing a customer's details, and it can only ever reach the
 * administrator who asked for it.
 */
router.post('/test', requireAuth, async (req, res, next) => {
  try {
    if (!pushEnabled) {
      /* Answered directly rather than thrown: the generic handler replaces the
         message of every 5xx with a generic one, and an administrator deserves
         to be told this is a configuration gap, not a crash. */
      return res.status(503).json({
        ok: false,
        error:
          'Push notifications are not configured on this server. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY, then restart the API.'
      });
    }

    const result = await notifyUsers([req.user._id], {
      _id: 'test',
      source: 'test'
    });

    res.json({
      ok: true,
      delivered: result.sent,
      failed: result.failed,
      removed: result.removed,
      message: result.sent
        ? 'Test notification sent to every device on this account.'
        : 'No device on this account is subscribed. Enable notifications first.'
    });
  } catch (error) {
    next(error);
  }
});

/** Remove every expired device this administrator owns. */
router.post('/cleanup', requireAuth, async (req, res, next) => {
  try {
    const result = await PushSubscription.deleteMany({ user: req.user._id, failedAt: { $ne: null } });
    res.json({ ok: true, removed: result.deletedCount });
  } catch (error) {
    next(error);
  }
});

export default router;
