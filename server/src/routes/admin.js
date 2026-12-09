import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { contentSchema } from '../validators/schemas.js';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';
import { Review } from '../models/Review.js';
import { Trainer } from '../models/Trainer.js';
import { Enquiry } from '../models/Enquiry.js';
import { Activity } from '../models/Activity.js';
import { logActivity, actorOf } from '../lib/activity.js';
import { sanitizeContent } from '../lib/sanitize.js';

const router = Router();
router.use(requireAuth);

/* ------------------------------------------------------------------ stats */

router.get('/stats', async (_req, res, next) => {
  try {
    const [totalReviews, pendingReviews, approvedReviews, rejectedReviews, trainers, enquiries, newEnquiries, galleryCount, socialCount] =
      await Promise.all([
        Review.countDocuments(),
        Review.countDocuments({ status: 'pending' }),
        Review.countDocuments({ status: 'approved' }),
        Review.countDocuments({ status: 'rejected' }),
        Trainer.countDocuments(),
        Enquiry.countDocuments(),
        Enquiry.countDocuments({ status: 'new' }),
        import('../models/GalleryItem.js').then(m => m.GalleryItem.countDocuments()),
        import('../models/SocialPost.js').then(m => m.SocialPost.countDocuments())
      ]);

    res.json({
      ok: true,
      stats: {
        reviews: { total: totalReviews, pending: pendingReviews, approved: approvedReviews, rejected: rejectedReviews },
        trainers: trainers,
        enquiries: { total: enquiries, new: newEnquiries },
        content: { gallery: galleryCount, social: socialCount }
      }
    });
  } catch (error) {
    next(error);
  }
});

/* --------------------------------------------------------------- activity */

router.get('/activity', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const items = await Activity.find().sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ ok: true, items });
  } catch (error) {
    next(error);
  }
});

/* ---------------------------------------------------------------- content */

router.get('/content', async (_req, res, next) => {
  try {
    const doc = await SiteContent.findOne({ key: 'main' }).lean();
    res.json({ ok: true, content: doc?.data || SITE_CONTENT_DEFAULTS });
  } catch (error) {
    next(error);
  }
});

/**
 * Writes the editable page copy.
 * The patch is sanitized (only a small allowlist of inline tags survives) and
 * deep-merged into the stored document, so a partial update never wipes the
 * sections it did not mention.
 */
router.put('/content', requireRole('owner', 'admin', 'editor'), validate(contentSchema), async (req, res, next) => {
  try {
    const patch = sanitizeContent(req.valid.body);
    const doc = await SiteContent.findOne({ key: 'main' });
    const merged = deepMerge(structuredClone(SITE_CONTENT_DEFAULTS), doc?.data || {}, patch);

    if (doc) {
      doc.data = merged;
      await doc.save();
    } else {
      await SiteContent.create({ key: 'main', data: merged });
    }

    await logActivity({
      type: 'content.updated',
      message: 'Website copy updated',
      actor: actorOf(req),
      targetType: 'content',
      targetId: 'main'
    });

    res.json({ ok: true, content: merged });
  } catch (error) {
    next(error);
  }
});

/* ----------------------------------------------------------------- users */

router.get('/users', requireRole('owner', 'admin'), async (_req, res, next) => {
  try {
    const { User } = await import('../models/User.js');
    const users = await User.find().select('name email role active lastLoginAt createdAt').sort({ createdAt: 1 }).lean();
    res.json({ ok: true, items: users });
  } catch (error) {
    next(error);
  }
});

export default router;

function deepMerge(target, ...sources) {
  for (const source of sources) {
    if (!source || typeof source !== 'object') continue;
    for (const [key, value] of Object.entries(source)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) target[key] = {};
        deepMerge(target[key], value);
      } else {
        target[key] = value;
      }
    }
  }
  return target;
}
