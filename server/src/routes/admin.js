import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Review } from '../models/Review.js';
import { Trainer } from '../models/Trainer.js';
import { Enquiry } from '../models/Enquiry.js';
import { Activity } from '../models/Activity.js';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';
import { membershipSchema } from '../validators/schemas.js';
import { logActivity, actorOf } from '../lib/activity.js';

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

/* ------------------------------------------------------------ membership */

const membershipTiersOf = data => {
  const tiers = data?.membership?.tiers;
  return Array.isArray(tiers) ? tiers : null;
};

/** The contact settings the WhatsApp CTA reads, merged over their defaults. */
const membershipSettingsOf = data => {
  const defaults = SITE_CONTENT_DEFAULTS?.site || {};
  const membership = SITE_CONTENT_DEFAULTS?.membership || {};
  return {
    whatsapp: String(data?.site?.whatsapp ?? defaults.whatsapp ?? ''),
    phone: String(data?.site?.phone ?? defaults.phone ?? ''),
    whatsappMessage: String(data?.membership?.whatsappMessage ?? membership.whatsappMessage ?? '')
  };
};

router.get('/membership', async (_req, res, next) => {
  try {
    const doc = await SiteContent.findOne({ key: 'main' }).lean();
    const fallback = SITE_CONTENT_DEFAULTS?.membership?.tiers || [];
    res.json({
      ok: true,
      items: membershipTiersOf(doc?.data) ?? fallback,
      settings: membershipSettingsOf(doc?.data)
    });
  } catch (error) {
    next(error);
  }
});

router.put(
  '/membership',
  requireRole('owner', 'admin', 'editor'),
  validate(membershipSchema),
  async (req, res, next) => {
    try {
      const tiers = req.valid.body.tiers.map(tier => ({
        name: tier.name.trim(),
        validity: tier.validity.trim(),
        price: tier.price.trim(),
        benefits: tier.benefits.map(benefit => benefit.trim()).filter(Boolean),
        note: tier.note.trim()
      }));

      /* Atomic, path-scoped writes. `$set` touches only the pass list and, when
         sent, the contact settings — every sibling in `SiteContent.data` is
         preserved, so saving the passes can never clear the About page. */
      const update = { 'data.membership.tiers': tiers };
      const settings = req.valid.body.settings;
      if (settings) {
        update['data.site.whatsapp'] = settings.whatsapp.trim();
        update['data.site.phone'] = settings.phone.trim();
        update['data.membership.whatsappMessage'] = settings.whatsappMessage.trim();
      }

      await SiteContent.findOneAndUpdate(
        { key: 'main' },
        { $set: update },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );

      await logActivity({
        type: 'content.updated',
        message: `Membership cards updated (${tiers.length} ${tiers.length === 1 ? 'card' : 'cards'})`,
        actor: actorOf(req),
        targetType: 'membership',
        targetId: 'main'
      });

      const doc = await SiteContent.findOne({ key: 'main' }).lean();
      res.json({ ok: true, items: tiers, settings: membershipSettingsOf(doc?.data) });
    } catch (error) {
      next(error);
    }
  }
);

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
