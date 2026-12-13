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

    /* Repair two legacy production values only. These updates are
       path-scoped and never touch phones, WhatsApp, or any other section.
       Stored custom founder copy is preserved unless a field is empty. */
    if (copy.site.address === 'Kalindi Kunj Rd, Jamia Nagar, Block A, Jamia Nagar, Okhla, New Delhi, Delhi 110025') {
      copy.site.address = SITE_CONTENT_DEFAULTS.site.address;
      copy.site.mapUrl = SITE_CONTENT_DEFAULTS.site.mapUrl;
      await SiteContent.findOneAndUpdate(
        { key: 'main', 'data.site.address': 'Kalindi Kunj Rd, Jamia Nagar, Block A, Jamia Nagar, Okhla, New Delhi, Delhi 110025' },
        { $set: { 'data.site.address': copy.site.address, 'data.site.mapUrl': copy.site.mapUrl } }
      );
    }

    if (!copy.site.whatsapp) {
      copy.site.whatsapp = SITE_CONTENT_DEFAULTS.site.whatsapp;
      await SiteContent.findOneAndUpdate(
        { key: 'main', $or: [{ 'data.site.whatsapp': { $exists: false } }, { 'data.site.whatsapp': '' }] },
        { $set: { 'data.site.whatsapp': copy.site.whatsapp } }
      );
    }

    const founderFields = [
      ['founderLabel', '03 — Founder'],
      ['founderQuote', ['The floor should', 'ask something of', 'you.']],
      ['founderRole', 'Founder & head coach'],
      ['founderMessage1', 'The room should be honest. Good kit, enough space, no theatre — and a coaching team that would rather fix your setup than sell you a shortcut.'],
      ['founderVision', 'A training culture in Okhla that takes the quiet work seriously: stronger beginners, patient lifters, and a floor people return to because the standard holds.']
    ];
    for (const [field, value] of founderFields) {
      if (!copy.about[field] || (Array.isArray(copy.about[field]) && copy.about[field].length === 0)) {
        copy.about[field] = value;
        await SiteContent.findOneAndUpdate(
          { key: 'main', $or: [{ [`data.about.${field}`]: { $exists: false } }, { [`data.about.${field}`]: '' }, { [`data.about.${field}`]: [] }] },
          { $set: { [`data.about.${field}`]: value } }
        );
      }
    }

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
