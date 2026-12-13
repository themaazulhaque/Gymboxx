import { Router } from 'express';
import { Trainer } from '../models/Trainer.js';
import { GalleryItem } from '../models/GalleryItem.js';
import { SocialPost } from '../models/SocialPost.js';
import { Testimonial } from '../models/Testimonial.js';
import { EquipmentItem } from '../models/EquipmentItem.js';
import { Achievement } from '../models/Achievement.js';
import { Offer } from '../models/Offer.js';
import { crudRouter } from '../lib/crudRouter.js';
import { nextGallerySlot, GALLERY_SEQUENCE, slotById } from '../lib/slots.js';
import { requireAuth } from '../middleware/auth.js';
import {
  achievementSchema,
  achievementUpdateSchema,
  equipmentSchema,
  equipmentUpdateSchema,
  gallerySchema,
  galleryUpdateSchema,
  listQuerySchema,
  offerSchema,
  offerUpdateSchema,
  socialSchema,
  socialUpdateSchema,
  testimonialSchema,
  testimonialUpdateSchema,
  trainerSchema,
  trainerUpdateSchema
} from '../validators/schemas.js';

const router = Router();

/* -------------------------------------------------------------- trainers */

router.use(
  '/trainers',
  crudRouter({
    model: Trainer,
    schema: trainerSchema,
    updateSchema: trainerUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['name', 'role', 'bio'],
    activityType: 'trainer.updated',
    activity: {
      created: item => `Trainer profile added: ${item.name}`,
      updated: item => `Trainer profile updated: ${item.name}`,
      deleted: item => `Trainer profile deleted: ${item.name}`
    }
  })
);

/* --------------------------------------------------------------- gallery */

/**
 * The mosaic frame the next uploaded gallery photograph will occupy.
 *
 * The admin form asks for this so the framer can show the exact frame the
 * layout has already decided on — the administrator positions and zooms inside
 * it and never chooses the shape. The position is assigned by the server on
 * create, so this is a read-only preview of the fixed sequence, not a choice.
 */
router.get('/gallery/next-slot', requireAuth, async (req, res, next) => {
  try {
    const count = await GalleryItem.countDocuments();
    const slot = nextGallerySlot(count);
    res.json({
      ok: true,
      slot,
      ratio: slotById(slot).ratio,
      index: count % GALLERY_SEQUENCE.length,
      total: count,
      sequence: GALLERY_SEQUENCE
    });
  } catch (error) {
    next(error);
  }
});

router.use(
  '/gallery',
  crudRouter({
    model: GalleryItem,
    schema: gallerySchema,
    updateSchema: galleryUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['caption', 'alt'],
    sort: { position: 1, createdAt: 1, _id: 1 },
    activityType: 'gallery.updated',
    /* The website assigns the mosaic position, so the fixed rhythm holds however
       many frames are added or removed. A position sent by a client is ignored:
       the layout is not the administrator's to rearrange. */
    beforeCreate: async payload => {
      const count = await GalleryItem.countDocuments();
      return { ...payload, slot: nextGallerySlot(count) };
    },
    activity: {
      created: item => `Gallery frame added: ${item.caption || item.image}`,
      updated: item => `Gallery frame updated: ${item.caption || item.image}`,
      deleted: item => `Gallery frame deleted: ${item.caption || item.image}`
    }
  })
);

/* ---------------------------------------------------------------- social */

router.use(
  '/social',
  crudRouter({
    model: SocialPost,
    schema: socialSchema,
    updateSchema: socialUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['title', 'caption', 'url'],
    activityType: 'social.updated',
    activity: {
      created: item => `${item.platform} post added: ${item.title || item.index}`,
      updated: item => `${item.platform} post updated: ${item.title || item.index}`,
      deleted: item => `${item.platform} post deleted: ${item.title || item.index}`
    }
  })
);

/* ----------------------------------------------------------- testimonials */

router.use(
  '/testimonials',
  crudRouter({
    model: Testimonial,
    schema: testimonialSchema,
    updateSchema: testimonialUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['name', 'caption'],
    activityType: 'social.updated',
    activity: {
      created: item => `Testimonial added: ${item.name || item.index}`,
      updated: item => `Testimonial updated: ${item.name || item.index}`,
      deleted: item => `Testimonial deleted: ${item.name || item.index}`
    }
  })
);

/* ------------------------------------------------------------- equipment */

router.use(
  '/equipment',
  crudRouter({
    model: EquipmentItem,
    schema: equipmentSchema,
    updateSchema: equipmentUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['title', 'subtitle'],
    /* One fixed shape for every equipment plate — the layout decides it. */
    beforeCreate: async payload => ({ ...payload, slot: 'equipment' }),
    activityType: 'gallery.updated',
    activity: {
      created: item => `Equipment item added: ${item.title || item.image}`,
      updated: item => `Equipment item updated: ${item.title || item.image}`,
      deleted: item => `Equipment item deleted: ${item.title || item.image}`
    }
  })
);

/* ----------------------------------------------------------- achievements */

router.use(
  '/achievements',
  crudRouter({
    model: Achievement,
    schema: achievementSchema,
    updateSchema: achievementUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['title', 'description', 'category'],
    sort: { position: 1, createdAt: 1, _id: 1 },
    activityType: 'content.updated',
    activity: {
      created: item => `Achievement added: ${item.title}`,
      updated: item => `Achievement updated: ${item.title}`,
      deleted: item => `Achievement deleted: ${item.title}`
    }
  })
);

/* ---------------------------------------------------------------- offers */

router.use(
  '/offers',
  crudRouter({
    model: Offer,
    schema: offerSchema,
    updateSchema: offerUpdateSchema,
    listQuery: listQuerySchema,
    searchFields: ['label'],
    activityType: 'content.updated',
    activity: {
      created: item => `Ticker message added: ${item.label}`,
      updated: item => `Ticker message updated: ${item.label}`,
      deleted: item => `Ticker message deleted: ${item.label}`
    }
  })
);

export default router;
