import { Router } from 'express';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';
import { Offer } from '../models/Offer.js';
import { Trainer } from '../models/Trainer.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { SocialPost, resolveMedia } from '../models/SocialPost.js';
import { Testimonial } from '../models/Testimonial.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { Review } from '../models/Review.js';

const router = Router();

/**
 * One payload with everything the public pages need.
 * The Next.js server components fetch this and render from the database, so a
 * change in the admin panel shows on the public site immediately.
 *
 * Social posts are normalised through `resolveMedia`, which folds the legacy
 * thumbnail/preview-copy fields into the media-source fields so the renderer
 * has one shape to read — `mediaKind`, `mediaImage`, `mediaVideo`, `mediaCover`
 * and `mediaUrl`. The original fields are still in the payload, so nothing
 * that reads them breaks.
 */
router.get('/site', async (_req, res, next) => {
  try {
    const [content, offers, trainers, gallery, social, testimonials, equipment, reviews] = await Promise.all([
      SiteContent.findOne({ key: 'main' }).lean(),
      Offer.find({ published: true }).sort({ position: 1 }).lean(),
      Trainer.find({ published: true }).sort({ position: 1 }).lean(),
      GalleryItem.find({ published: true }).sort({ position: 1, createdAt: 1, _id: 1 }).lean(),
      SocialPost.find({ published: true }).sort({ position: 1 }).lean(),
      Testimonial.find({ published: true }).sort({ position: 1 }).lean(),
      EquipmentItem.find({ published: true }).sort({ position: 1 }).lean(),
      // Only approved reviews are ever exposed publicly.
      Review.find({ status: 'approved' }).sort({ featured: -1, publishedAt: -1, createdAt: -1 }).lean()
    ]);

    const normalised = social.map(resolveMedia);

    res.json({
      ok: true,
      content: content?.data || SITE_CONTENT_DEFAULTS,
      offers,
      trainers,
      gallery,
      social: {
        instagram: normalised.filter(s => s.platform === 'instagram'),
        youtube: normalised.filter(s => s.platform === 'youtube')
      },
      testimonials,
      equipment,
      reviews
    });
  } catch (error) {
    next(error);
  }
});

/** Lightweight health probe used by the admin panel and deploy checks. */
router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'gymboxx-api', time: new Date().toISOString() });
});

export default router;
