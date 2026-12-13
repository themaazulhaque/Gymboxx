import { Router } from 'express';
import { SiteContent, SITE_CONTENT_DEFAULTS } from '../models/SiteContent.js';
import { Offer } from '../models/Offer.js';
import { Trainer } from '../models/Trainer.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { SocialPost, resolveMedia } from '../models/SocialPost.js';
import { Testimonial } from '../models/Testimonial.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { Achievement } from '../models/Achievement.js';
import { Review } from '../models/Review.js';
import { slotById, galleryRatioOf } from '../lib/slots.js';
import { health } from './health.js';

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
    const [content, offers, trainers, gallery, social, testimonials, equipment, reviews, achievements] = await Promise.all([
      SiteContent.findOne({ key: 'main' }).lean(),
      Offer.find({ published: true }).sort({ position: 1 }).lean(),
      Trainer.find({ published: true }).sort({ position: 1 }).lean(),
      GalleryItem.find({ published: true }).sort({ position: 1, createdAt: 1, _id: 1 }).lean(),
      SocialPost.find({ published: true }).sort({ position: 1 }).lean(),
      Testimonial.find({ published: true }).sort({ position: 1 }).lean(),
      EquipmentItem.find({ published: true }).sort({ position: 1 }).lean(),
      // Only approved reviews are ever exposed publicly.
      Review.find({ status: 'approved' }).sort({ featured: -1, publishedAt: -1, createdAt: -1 }).lean(),
      Achievement.find({ published: true }).sort({ position: 1, createdAt: 1, _id: 1 }).lean()
    ]);

    const normalised = social.map(resolveMedia);

    /* Every gallery frame reports the shape it is displayed at, resolved by the
       fixed sequence — the stored shape when the file was framed, otherwise the
       shape its position in the mosaic always has. Equipment plates report the
       one fixed shape the layout gives them. Both fall back safely for records
       written before either field existed. */
    const frames = gallery.map((item, index) => ({ ...item, ratio: galleryRatioOf(item, index) }));
    const plates = equipment.map(item => ({
      ...item,
      ratio: Number.isFinite(item.ratio) && item.ratio > 0 ? item.ratio : slotById(item.slot || 'equipment').ratio
    }));

    /* Fill newly-added copy fields from the defaults so a document written
       before a section existed still renders complete. Stored values win. */
    const stored = content?.data || {};
    const copy = {
      ...structuredClone(SITE_CONTENT_DEFAULTS),
      ...stored,
      site: { ...SITE_CONTENT_DEFAULTS.site, ...(stored.site || {}) },
      membership: { ...SITE_CONTENT_DEFAULTS.membership, ...(stored.membership || {}) },
      about: { ...SITE_CONTENT_DEFAULTS.about, ...(stored.about || {}) }
    };

    res.json({
      ok: true,
      content: copy,
      offers,
      trainers,
      gallery: frames,
      social: {
        instagram: normalised.filter(s => s.platform === 'instagram'),
        youtube: normalised.filter(s => s.platform === 'youtube')
      },
      testimonials,
      equipment: plates,
      achievements,
      reviews
    });
  } catch (error) {
    next(error);
  }
});

/** Lightweight health probe, identical to the root `/health` endpoint. */
router.get('/health', health);
router.head('/health', health);

export default router;
